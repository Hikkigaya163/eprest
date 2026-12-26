import { db, digest, ensure, type Q } from "./db";
import { unseal, seal } from "./vault";
import { TOTP, Secret } from "otpauth";
import type { User } from "./model";

export async function throttle(key: string, limit: number, seconds = 60) {
  const { q } = await db();
  const [row] = await q(
    `insert into request_limits(bucket,attempts,expires) values ($1,1,now()+$2::int*interval '1 second')
 on conflict(bucket) do update set
 attempts=case when request_limits.expires<=now() then 1 else request_limits.attempts+1 end,
 expires=case when request_limits.expires<=now() then excluded.expires else request_limits.expires end
 returning attempts`,
    [digest("throttle:" + key), seconds],
  );
  if (Math.random() < 0.02)
    await q("delete from request_limits where expires<=now()");
  ensure(
    row.attempts <= limit,
    "Muitas tentativas. Aguarde alguns minutos antes de repetir.",
    429,
  );
}

type Manager = {
  id: string;
  email: string;
  secret: string | null;
  enabled: boolean;
  mfa_step: string | number | null;
};
export async function authenticator(q: Q, p: Manager) {
  const secret = p.secret?.startsWith("box:")
    ? await unseal<string>(p.secret.slice(4), "mfa:" + p.id)
    : p.secret || new Secret({ size: 20 }).base32;
  if (!p.secret?.startsWith("box:"))
    await q("update people set secret=$1 where id=$2", [
      "box:" + (await seal(secret, "mfa:" + p.id)),
      p.id,
    ]);
  return {
    secret,
    totp: new TOTP({ issuer: "EPREST", label: p.email, secret }),
  };
}
export async function matchMfa(q: Q, u: Manager, totp: TOTP, code: unknown) {
  const token = String(code || "");
  const timestamp = Date.now();
  const delta = /^\d{6}$/.test(token)
    ? totp.validate({ token, timestamp, window: 1 })
    : null;
  ensure(delta !== null, "Código do autenticador incorreto.", 400);
  const step = Math.floor(timestamp / 30000) + delta;
  const [ok] = await q(
    "update people set enabled=true,mfa_step=$2 where id=$1 and (mfa_step is null or mfa_step<$2) returning id",
    [u.id, step],
  );
  ensure(
    ok,
    "Este código já foi usado. Aguarde o próximo código do autenticador.",
    400,
  );
}
export async function confirmManager(q: Q, user: User, code: unknown) {
  const [p] = await q(
    "select id,email,secret,enabled,mfa_step,role from people where id=$1 and not blocked for update",
    [user.id],
  );
  ensure(p && p.role === user.role && p.role !== "student");
  ensure(
    p.secret && p.enabled,
    "Entre novamente e configure o autenticador.",
    403,
  );
  await matchMfa(q, p, (await authenticator(q, p)).totp, code);
}
