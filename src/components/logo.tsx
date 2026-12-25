// The SLAPS logo: one of a family, each an object cut like a gem on the same two lines (chosen by
// the owner on 25 Dec 2026). The lettering is drawn, so no font has to load. Plain colours only: a
// gradient shared by name goes missing when the first copy on the page is hidden.
export function SlapsMark({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" style={{ flex: "none" }}>
      <circle cx="11" cy="15.2" r="3.6" fill="#df5db7"/>
      <path d="M11 20.4L4 25L4 33L11 33Z" fill="#d0359f" stroke="#d0359f" strokeWidth=".35" strokeLinejoin="round"/>
      <path d="M11 20.4L16 23.5L16 33L11 33Z" fill="#a5277e" stroke="#a5277e" strokeWidth=".35" strokeLinejoin="round"/>
      <circle cx="37" cy="15.2" r="3.6" fill="#a5277e"/>
      <path d="M37 20.4L32 23.5L32 33L37 33Z" fill="#a5277e" stroke="#a5277e" strokeWidth=".35" strokeLinejoin="round"/>
      <path d="M37 20.4L44 25L44 33L37 33Z" fill="#781c5b" stroke="#781c5b" strokeWidth=".35" strokeLinejoin="round"/>
      <circle cx="24" cy="8.6" r="4.9" fill="#f0b2dd"/>
      <path d="M24 15.4L14 21.4L17.5 27Z" fill="#e888ca" stroke="#e888ca" strokeWidth=".35" strokeLinejoin="round"/>
      <path d="M24 15.4L17.5 27L30.5 27Z" fill="#f7d4ec" stroke="#f7d4ec" strokeWidth=".35" strokeLinejoin="round"/>
      <path d="M24 15.4L30.5 27L34 21.4Z" fill="#d0359f" stroke="#d0359f" strokeWidth=".35" strokeLinejoin="round"/>
      <path d="M14 21.4L17.5 27L14 33Z" fill="#df5db7" stroke="#df5db7" strokeWidth=".35" strokeLinejoin="round"/>
      <path d="M17.5 27L24 33L14 33Z" fill="#d0359f" stroke="#d0359f" strokeWidth=".35" strokeLinejoin="round"/>
      <path d="M17.5 27L30.5 27L24 33Z" fill="#e888ca" stroke="#e888ca" strokeWidth=".35" strokeLinejoin="round"/>
      <path d="M30.5 27L34 33L24 33Z" fill="#a5277e" stroke="#a5277e" strokeWidth=".35" strokeLinejoin="round"/>
      <path d="M30.5 27L34 21.4L34 33Z" fill="#781c5b" stroke="#781c5b" strokeWidth=".35" strokeLinejoin="round"/>
      <path d="M3 37.5h42" stroke="#e888ca" strokeWidth="3.2" strokeLinecap="round"/>
      <path d="M15 42.5h18" stroke="#a5277e" strokeWidth="2.4" strokeLinecap="round"/>
    </svg>
  );
}

/** The sign with the name. The name takes the colour of the text around it; `light` is for white pages. */
export function SlapsLogo({ size = 40, light = false }: { size?: number; light?: boolean }) {
  const accent = light ? "#a5277e" : "#e888ca";
  return (
    <span role="img" aria-label="SLAPS" style={{ display: "inline-flex", alignItems: "center", gap: size * 0.24, maxWidth: "100%" }}>
      <SlapsMark size={size} />
      <svg viewBox="0 0 304 84" height={size * 0.6} aria-hidden="true" style={{ display: "block", width: "auto", maxWidth: "100%" }}>
        <path d="M17 14Q17 17 19 20Q21 23 24 25Q28 28 31 30Q35 32 38 35Q42 38 44 41Q46 45 46 49Q46 55 43 59Q41 63 36 65Q31 67 25 67Q22 67 18 67Q15 66 13 65Q10 64 9 63Q8 63 8 63Q8 62 8 61L7 45Q7 45 8 45Q8 45 8 45Q10 48 12 52Q14 55 16 58Q18 61 21 63Q24 65 27 65Q30 65 32 64Q34 63 35 61Q36 59 36 55Q36 50 34 47Q32 44 29 41Q26 39 22 36Q19 34 15 32Q12 29 10 26Q8 23 8 18Q8 13 11 9Q14 6 19 4Q24 2 29 2Q33 2 36 3Q40 4 42 5Q43 5 43 6Q44 6 44 7V21Q44 22 43 22Q43 22 42 22Q42 20 41 18Q40 15 38 12Q36 9 33 7Q30 5 26 5Q24 5 22 6Q20 7 19 9Q17 10 17 14ZM77 12V58Q77 60 77 61Q78 62 79 63Q80 63 82 63H86Q94 63 99 59Q105 55 107 48Q107 48 108 48Q108 48 108 48Q108 51 108 56Q107 61 107 64Q107 66 106 66H58Q58 66 58 65Q58 65 58 65Q62 65 63 64Q65 64 65 62Q66 61 66 58V12Q66 9 65 7Q65 6 63 5Q62 5 58 5Q58 5 58 4Q58 4 58 4Q61 4 64 4Q68 4 71 4Q75 4 78 4Q81 4 84 4Q84 4 84 4Q84 5 84 5Q81 5 79 5Q78 6 77 7Q77 9 77 12Z" fill="currentColor"/>
      <path d="M131 43 133 40H161L162 43ZM186 65Q186 65 186 65Q186 66 186 66Q183 66 179 66Q176 66 173 66Q170 66 167 66Q165 66 162 66Q161 66 161 65Q161 65 162 65Q166 65 166 63Q167 62 165 57L144 16L149 8L129 52Q127 58 129 61Q132 65 137 65Q138 65 138 65Q138 66 137 66Q134 66 132 66Q129 66 126 66Q122 66 119 66Q117 66 114 66Q113 66 113 65Q113 65 114 65Q116 65 118 64Q120 62 122 59Q124 56 127 51L148 3Q148 3 149 3Q150 3 150 3L175 52Q178 57 179 60Q181 62 183 64Q184 65 186 65ZM211 58Q211 60 212 62Q213 64 215 64Q217 65 221 65Q221 65 221 65Q221 66 221 66Q218 66 214 66Q210 66 206 66Q202 66 199 66Q196 66 193 66Q193 66 193 65Q193 65 193 65Q196 65 198 64Q199 64 200 62Q200 61 200 58V12Q200 9 200 7Q199 6 198 5Q196 5 193 5Q193 5 193 4Q193 4 193 4Q196 4 199 4Q202 4 206 4Q208 4 212 3Q216 3 219 3Q226 3 230 5Q235 6 238 10Q241 14 241 20Q241 25 240 28Q238 32 234 35Q231 37 227 39Q223 40 219 40Q218 40 217 40Q216 40 215 39Q214 39 215 39Q215 38 215 38Q216 38 217 38Q218 38 218 38Q221 38 224 37Q226 35 228 31Q229 27 229 22Q229 17 228 13Q226 9 223 7Q220 5 216 5Q214 5 213 6Q212 6 212 8Q211 9 211 12ZM266 14Q266 17 268 20Q270 23 273 25Q277 28 280 30Q284 32 287 35Q291 38 293 41Q295 45 295 49Q295 55 292 59Q290 63 285 65Q280 67 274 67Q271 67 267 67Q264 66 261 65Q259 64 258 63Q257 63 257 63Q257 62 257 61L256 45Q256 45 257 45Q257 45 257 45Q259 48 261 52Q263 55 265 58Q267 61 270 63Q273 65 276 65Q279 65 281 64Q283 63 284 61Q285 59 285 55Q285 50 283 47Q281 44 278 41Q275 39 271 36Q268 34 264 32Q261 29 259 26Q257 23 257 18Q257 13 260 9Q263 6 268 4Q273 2 278 2Q282 2 285 3Q289 4 291 5Q292 5 292 6Q293 6 293 7V21Q293 22 292 22Q292 22 291 22Q291 20 290 18Q289 15 287 12Q285 9 282 7Q279 5 275 5Q273 5 271 6Q269 7 268 9Q266 10 266 14Z" fill={accent}/>
      </svg>
    </span>
  );
}
