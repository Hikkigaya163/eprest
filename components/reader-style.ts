// Escopo exclusivo da página de leitura, sem reaproveitar CSS ou scripts de um upload.
export const style = `
:host{display:block;font:400 17px/1.7 "Montserrat Variable",Arial,sans-serif;color:#102f4c;background:white;--navy:#092746;--gold:#ffc129;--soft:#eff5fb;--line:#dbe4ed;--blue:#075cae;--muted:#496480;color-scheme:light;letter-spacing:-.013em}
:host(:defined){display:block!important}
*{box-sizing:border-box}
button,input,output{font:inherit;color:inherit}
button{display:inline-flex;align-items:center;justify-content:center;gap:9px;cursor:pointer;border:0;background:none;padding:0;font-weight:650;letter-spacing:-.02em}
button:disabled{opacity:.5;cursor:default}
button:hover:enabled{filter:brightness(1.08)}
button:focus-visible,summary:focus-visible,a:focus-visible,input:focus-visible,.overflow:focus-visible{outline:3px solid #418fe0;outline-offset:4px}
button svg,svg{flex-shrink:0}
a{color:var(--blue);text-decoration-thickness:1px;text-underline-offset:3px;overflow-wrap:anywhere}
h1,h2,h3,p,figure,blockquote{margin:0;overflow-wrap:anywhere}
.shell{max-width:1170px;margin:auto;padding-inline:28px}
header{background:var(--navy);color:white;position:sticky;top:0;z-index:4}
.bar,.logo,.tools,.crumb,.eyebrow,.stats,.marker,.turn,.settings,.dialog-title,.saved,.rail-mark,form{display:flex;align-items:center}
.bar{height:73px;gap:28px}
.logo{gap:9px;text-align:left;font-weight:780;font-size:25px;letter-spacing:-.045em;line-height:1}
.logo small{display:block;font-size:9px;font-weight:540;margin-top:6px;letter-spacing:.045em;white-space:nowrap}
.crumb{overflow:hidden;text-overflow:ellipsis;font-size:13px;gap:15px;padding-left:27px;border-left:1px solid #ffffff45;white-space:nowrap;min-width:0}
.crumb b{max-width:230px;text-overflow:ellipsis;overflow:hidden}
.crumb svg{opacity:.55}
.tools{margin-left:auto;gap:14px}
.tools button{font-size:14px;min-width:42px;min-height:42px;border-radius:7px}
.tools button:hover{background:#ffffff14;color:var(--gold)}
.tools button svg{width:20px;height:20px;stroke-width:1.85}
.tools .menu{border:1px solid #ffffff55;padding-inline:16px}
.tools .back{padding-inline:10px}
.progress{position:absolute;height:3px;bottom:-1px;width:100%;background:#ffffff15}
.progress span{display:block;height:100%;background:var(--gold);transition:width .15s}
.hero{isolation:isolate;overflow:hidden;position:relative;background:#062342;color:white}
.cover,.wash{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:-2}
.wash{z-index:-1;background:linear-gradient(90deg,rgba(1,24,48,.99),rgba(1,28,54,.97) 25%,rgba(2,31,58,.76) 45%,rgba(1,25,45,.07) 73%,rgba(2,24,44,.02))}
.hero-text{padding-block:clamp(52px,6.1vw,86px) clamp(58px,6.9vw,94px)}
.eyebrow,.marker b,.rail>strong{font-size:13px;color:var(--gold);font-weight:730;text-transform:uppercase;letter-spacing:.135em;line-height:1.55}
.eyebrow{gap:14px}
.eyebrow:before{content:"";width:40px;height:3px;background:var(--gold)}
h1{font-size:clamp(44px,5.05vw,72px);max-width:65%;font-weight:775;line-height:1.09;letter-spacing:-.054em;margin:20px 0 18px;text-wrap:balance}
h1.long{font-size:clamp(40px,4.35vw,67px);max-width:62%}
em{font-style:normal;color:var(--gold)}
.subtitle{max-width:min(560px,58%);font-size:18px;color:#f2f6fe;font-weight:450;line-height:1.7}
.stats{margin-top:22px;gap:8px;font-size:14px;color:#f0f5fa;flex-wrap:wrap;letter-spacing:-.02em}
.stats i{display:block;width:1px;height:16px;background:#ffffff50;margin-inline:8px}
.stats svg{width:18px;height:18px;stroke-width:1.7}
.start,.next,.retry{background:var(--gold);color:var(--navy);border-radius:8px;font-size:16px;font-weight:720;padding:15px 24px;line-height:1.5;gap:22px}
.start{margin-top:32px}
.stripes{position:absolute;right:5.4%;bottom:0;transform:skewX(-32deg);display:flex;gap:7px;z-index:-1}
.stripes i{height:80px;width:16px;background:var(--gold)}
.stripes i:nth-child(2){opacity:.68}
.stripes i:first-child{opacity:.38}
.grid{display:grid;grid-template-columns:272px minmax(0,1fr);gap:75px;align-items:start;padding-top:64px;padding-bottom:100px}
.rail{position:sticky;top:110px}
.rail>strong{display:block;color:var(--muted);font-size:12px;margin:4px 0 17px}
nav{overscroll-behavior:contain;overflow-y:auto;scrollbar-width:thin;scrollbar-color:#d7e0e9 transparent}
.rail nav{max-height:calc(100dvh - 222px)}
nav button{width:100%;text-align:left;padding:10px 14px;gap:15px;border-radius:8px;margin:1px 0;display:flex;justify-content:flex-start;font-size:14px;font-weight:500;color:#405b79;line-height:1.55}
nav button span{flex:1;overflow-wrap:anywhere}
nav button b{color:#607b98;font-size:12px;letter-spacing:.01em}
nav button:hover,nav button[aria-current]{background:var(--soft);color:var(--blue)}
nav button[aria-current],nav button[aria-current] b{font-weight:700;color:var(--blue)}
nav button:focus-visible{outline-offset:-3px}
.rail-mark{color:var(--muted);gap:7px;padding:16px 5px 0;margin-top:16px;border-top:1px solid var(--line);font-size:12px}
main,.part{scroll-margin-top:108px}
.marker{flex-wrap:wrap;gap:15px;color:#5b7190;font-size:12px;margin-bottom:14px}
.marker b{letter-spacing:.11em;color:var(--blue);font-size:12px}
.marker span{padding-left:15px;border-left:1px solid #c3d3e2}
h2{font-size:2em;font-weight:745;line-height:1.2;letter-spacing:-.042em;margin-bottom:30px;color:var(--navy)}
h3{font-size:1.3em;font-weight:710;letter-spacing:-.025em;line-height:1.36;margin:30px 0 11px;color:var(--navy)}
article{line-height:1.82;color:#263f55}
article p{margin:13px 0 19px}
article strong{font-weight:700}
article .item{margin:9px 0 9px 12px;padding-left:21px;text-indent:-18px}
article .lead{font-size:1.16em;line-height:1.65;font-weight:560;color:#142f4a}
article .small,figcaption{font-size:.86em;color:#506882}
article aside,blockquote{border-left:4px solid #348ac7;background:#eef7fd;border-radius:0 13px 13px 0;padding:20px 24px;margin:22px 0}
article .warning{border-color:var(--gold);background:#fff6dc;color:#523c16}
article aside p{margin:4px 0 0}
article aside strong{color:var(--navy)}
figure{margin-block:26px;text-align:center}
figure img{max-width:100%;height:auto;border-radius:12px;display:block;margin:auto}
figcaption{margin-top:7px}
.overflow{border-radius:10px;overflow:auto;margin:20px 0;border:1px solid #ccd9e6;max-height:75dvh}
table{border-spacing:0;width:100%;font-size:.87em;line-height:1.55}
th,td{padding:12px;text-align:left;vertical-align:top;border-right:1px solid var(--line);border-bottom:1px solid var(--line);min-width:92px}
th{font-weight:650}
thead{position:sticky;top:0;background:var(--navy);color:white}
thead th{border-color:#37526b}
tbody tr:nth-child(even){background:var(--soft)}
.part{position:relative;display:flow-root}
.stamp{position:absolute;inset:0;margin:auto;width:fit-content;height:fit-content;max-width:94%;text-align:center;pointer-events:none;user-select:none;display:flex;align-items:center;justify-content:center;color:#163b620e;transform:rotate(-12deg);font-weight:760;letter-spacing:.05em;font-size:clamp(13px,1.3vw,20px);text-transform:uppercase}
details{font-size:.91em;border-block:1px solid var(--line);padding:16px 0;margin-top:24px}
details a{display:block;margin:9px 0}
summary{cursor:pointer;color:var(--navy);font-weight:650}
.saved{gap:7px;font-size:12px;color:var(--muted);margin:22px 0}
.saved span{margin-left:auto}
.turn{justify-content:space-between;gap:14px;border-top:1px solid var(--line);padding-top:24px}
.turn button{font-size:15px;gap:7px;min-height:44px}
.turn small{font-size:14px;white-space:nowrap;color:var(--muted)}
.turn svg{width:18px;height:18px}
.top{position:fixed;right:22px;bottom:22px;border-radius:50%;background:var(--navy);color:white;width:45px;height:45px;box-shadow:0 3px 12px #04192e21}
dialog{width:min(490px,94vw);max-height:88dvh;padding:0;color:var(--navy);border:none;border-radius:18px;box-shadow:0 16px 68px #06163141}
dialog::backdrop{background:rgba(3,24,45,.56)}
.dialog-body{padding:24px}
.dialog-title,.settings,form{gap:10px;margin-bottom:18px}
.dialog-title{justify-content:space-between}
.dialog-title h2{margin:0;font-size:1.36em}
.settings{font-size:14px;gap:12px;padding-block:14px;border-block:1px solid var(--line)}
.settings button:first-of-type{margin-left:auto}
.settings button,.dialog-title button{border-radius:7px;background:var(--soft);width:36px;height:36px}
.settings output{font-size:13px;min-width:40px;text-align:center}
dialog nav{max-height:52dvh;margin-top:10px}
input{border:1px solid #bacbd9;flex:1;min-width:0;border-radius:8px;line-height:1.5;padding:12px 14px;font-size:16px}
form .next{padding:12px 18px}
mark{background:#ffe194;color:var(--navy)}
.term{font-size:14px;color:var(--blue);margin-bottom:20px;text-align:left;overflow-wrap:anywhere}
@media(max-width:1000px){
.grid{grid-template-columns:220px minmax(0,1fr);gap:38px}
.crumb{display:none}
.subtitle{font-size:17px}
h1.long{max-width:75%}
.wash{background:linear-gradient(90deg,#041f3c 0%,#04213ec9 50%,#06234222)}
}
@media(max-width:820px){
.grid{display:block;padding-top:42px}
.rail{display:none}
main{font-size:inherit}
h2{font-size:1.67em}
.hero-text{padding-block:54px}
}
@media(max-width:610px){
:host{font-size:16px}
.bar{gap:10px;height:62px}
.shell{padding-inline:20px}
.tools{gap:4px}
.tools button{min-width:36px;padding:0;min-height:38px}
.tools .menu,.tools .back{padding:0}
.tools span{display:none}
.logo{font-size:20px;gap:5px}
.logo small{font-size:7px}
.logo svg{width:36px;height:36px}
.hero-text{padding-block:44px 52px}
h1,h1.long{font-size:clamp(33px,9vw,46px);max-width:100%;margin:17px 0 14px}
.subtitle{max-width:100%;font-size:16px}
.stats{font-size:12px;gap:6px}
.stats i{margin-inline:4px}
.wash{background:linear-gradient(90deg,#011d39ef,#031e3aae),linear-gradient(0deg,#00152f55,transparent)}
.cover{object-position:67% center}
.eyebrow{font-size:11px;gap:10px}
.eyebrow:before{width:28px}
.stripes i{height:50px;width:10px}
.stripes{right:8%}
.start{padding:13px 20px;margin-top:24px;font-size:15px}
.grid{padding-top:35px;padding-bottom:100px}
h2{margin-bottom:21px}
.marker,.marker b{font-size:11px;gap:9px}
.marker span{padding-left:9px}
article aside,blockquote{padding:16px 17px}
.turn{gap:10px}
.turn button{font-size:14px;gap:4px}
.turn .next{padding:11px 14px}
.turn button:first-child span{display:none}
.top{width:38px;height:38px;right:12px;bottom:12px}
.dialog-body{padding:18px}
.settings{gap:7px;font-size:13px}
.saved{font-size:11px;flex-wrap:wrap}
}
.book{overflow-x:clip}
@media print{.book{display:none!important}}
`;
