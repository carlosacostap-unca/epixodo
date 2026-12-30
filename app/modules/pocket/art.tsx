import s from "./pocket.module.css";

export function Sky() {
  return (
    <svg className={s.sky} viewBox="0 0 424 360" preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id="hills" x1="0" y1="0" x2=".8" y2="1"><stop stopColor="#294b69"/><stop offset="1" stopColor="#242247"/></linearGradient>
    <path id="star" d="M0-6Q0 0 5 0Q0 0 0 6Q0 0-5 0Q0 0 0-6" fill="#fff1bb" stroke="#fff1bb" strokeWidth="1.2"/></defs>
    <g fill="#bfdbff" opacity=".65">
    <circle cx="32" cy="89" r="1.3"/><circle cx="49" cy="111" r="1"/><circle cx="14" cy="192" r="1"/><circle cx="145" cy="76" r="1.6"/><circle cx="166" cy="52" r="1"/><circle cx="390" cy="80" r="1.7"/><circle cx="134" cy="239" r="1.4"/><circle cx="280" cy="238" r="1"/><circle cx="86" cy="236" r="1"/><circle cx="55" cy="72" r="1"/><circle cx="387" cy="112" r="1"/><circle cx="156" cy="193" r="1"/></g>
    <use href="#star" x="24" y="134"/><use href="#star" x="154" y="102"/><use href="#star" x="163" y="215"/>
    <path fill="url(#hills)" opacity=".68" d="M0 251Q66 225 180 274T424 217V360H0Z"/>
    <path fill="#1a304b" d="M0 281Q98 336 220 270T424 271V360H0Z"/>
    <path fill="#101c30" d="M0 307Q66 274 188 320T424 298V360H0Z"/>
    </svg>
  );
}

export function Epi() {
  return (
    <svg viewBox="0 0 160 166" aria-hidden="true">
    <defs>
    <radialGradient id="mint" cx=".34" cy=".18" r=".86"><stop stopColor="#f7fff3"/><stop offset=".44" stopColor="#b0f7e8"/><stop offset=".78" stopColor="#6cd9c8"/><stop offset="1" stopColor="#26989e"/></radialGradient>
    <linearGradient id="face" x1="0" y1="0" x2=".2" y2="1"><stop stopColor="#22365a"/><stop offset="1" stopColor="#0b1734"/></linearGradient>
    <radialGradient id="halo"><stop stopColor="#60ead1" stopOpacity=".43"/><stop offset="1" stopColor="#60ead1" stopOpacity="0"/></radialGradient>
    <radialGradient id="gold" cx=".3" cy=".2" r=".9"><stop stopColor="#fff8b8"/><stop offset="1" stopColor="#ffac4b"/></radialGradient>
    </defs>
    <ellipse cx="82" cy="155" rx="54" ry="9" fill="url(#halo)"/>
    <g className={s.fly}>
    <path d="M80 47Q80 25 103 20" fill="none" stroke="#82dacb" strokeWidth="5" strokeLinecap="round"/>
    <path fill="url(#gold)" d="M100 7Q103 4 105 9L108 14L116 15Q119 16 116 20L111 25L112 32Q112 36 108 34L101 31L95 34Q90 36 91 31L92 25L87 20Q84 16 88 15L96 14Z"/>
    <g fill="url(#mint)">
    <ellipse cx="52" cy="133" rx="14" ry="17" transform="rotate(24 52 133)"/>
    <ellipse cx="107" cy="132" rx="14" ry="17" transform="rotate(-28 107 132)"/>
    <path d="M42 88Q8 87 8 112Q9 125 34 113Z"/>
    <path d="M119 93Q142 61 151 78Q158 95 125 110Z"/>
    <path stroke="#cffff0" strokeWidth="1" d="M25 89C25 57 44 35 78 35C112 35 134 55 134 91Q134 137 80 137Q24 137 25 89Z"/>
    </g>
    <path d="M43 56Q54 43 72 43" stroke="white" opacity=".77" strokeWidth="4" strokeLinecap="round" fill="none"/>
    <rect x="37" y="57" width="90" height="57" rx="28" fill="url(#face)" stroke="#5dbab9" strokeWidth="2"/>
    <path d="M46 76Q55 60 79 63" stroke="white" opacity=".13" strokeWidth="3" strokeLinecap="round" fill="none"/>
    <g className={s.eyes} fill="#b7fff1"><rect x="60" y="73" width="9" height="17" rx="4.5"/><rect x="96" y="73" width="9" height="17" rx="4.5"/></g>
    <g fill="none" stroke="#b7fff1" strokeLinecap="round" strokeWidth="4"><path className={s.joy} d="M58 84q6-12 12 0M94 84q6-12 12 0"/><path d="M76 91q6 8 13 0" strokeWidth="3"/></g>
    <g fill="#ef9db5"><ellipse cx="55" cy="93" rx="6" ry="2.6"/><ellipse cx="110" cy="93" rx="6" ry="2.6"/></g>
    </g></svg>
  );
}
