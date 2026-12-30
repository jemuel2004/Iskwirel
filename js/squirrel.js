/* Iskwirrel the squirrel.
 *
 * Three hand-drawn SVGs: sitting (many poses), running and sleeping.
 * The pose is just an attribute, so changing it never redraws the picture:
 *
 *   Isk.squirrel('wave')                  -> SVG markup
 *   Isk.setPose(element, 'cheer', 1800)   -> cheer, then settle back to idle
 *
 * Poses: idle, wave, throw, read, think, cheer, oops, hold, sleep, run, and for the introduction
 * and the account pages: glide (under a leaf), juggle, hide (paws on the eyes) and peek
 * All movement lives in css/squirrel.css, except the swing of a throw (Isk.toss).
 */
(function (Isk) {
  'use strict';

  const SIT = `
  <svg class="sq-art sq-sit" viewBox="0 0 240 240" aria-hidden="true" focusable="false">
    <ellipse class="sq-shadow" cx="134" cy="227" rx="72" ry="7"/>
    <g class="sq-all">
      <g class="sq-tail">
        <path fill="var(--sq-dark)" d="M120 214C72 228 18 204 16 152C14 110 47 98 49 72C50 57 40 50 28 53C32 22 70 6 98 26C128 48 121 90 109 118C101 139 105 160 126 176Z"/>
        <path fill="var(--sq-fur)" d="M118 204C78 214 34 194 32 152C31 119 64 103 66 72C67 55 60 45 50 40C68 27 92 34 100 54C108 78 96 101 88 124C80 149 92 174 120 186Z"/>
        <path fill="var(--sq-light)" d="M108 196C78 200 49 182 48 153C48 126 76 106 80 76C82 62 78 52 72 46C86 48 93 60 93 74C92 98 76 116 71 138C66 163 84 184 108 190Z"/>
      </g>

      <g class="sq-body">
        <path fill="var(--sq-fur)" d="M142 116C176 116 192 152 190 186C188 214 168 225 142 225C116 225 96 214 94 186C92 152 108 116 142 116Z"/>
        <path fill="var(--sq-dark)" opacity=".5" d="M104 140C95 153 93 170 94 186C96 214 116 225 142 225C120 218 107 206 105 184C104 168 103 153 104 140Z"/>
        <path fill="var(--sq-cream)" d="M145 134C168 134 176 164 174 188C172 210 160 219 144 219C127 219 115 210 114 188C113 162 122 134 145 134Z"/>
        <g class="sq-lace">
          <path d="M122 128L143 172L164 128" fill="none" stroke="var(--sq-strap)" stroke-width="5" stroke-linejoin="round"/>
          <rect x="130" y="169" width="26" height="33" rx="4" fill="#fff" stroke="var(--sq-shade)" stroke-width="1.5"/>
          <path d="M130 173a4 4 0 0 1 4-4h18a4 4 0 0 1 4 4v4h-26z" fill="var(--sq-strap)"/>
          <circle cx="143" cy="186" r="4.2" fill="var(--sq-fur)"/>
          <path d="M136 196h14" stroke="var(--sq-shade)" stroke-width="2.4" stroke-linecap="round"/>
        </g>
      </g>

      <g class="sq-feet">
        <path fill="var(--sq-deep)" d="M98 226C96 214 108 209 120 210C132 211 138 218 137 226Z"/>
        <path fill="var(--sq-deep)" d="M149 226C148 218 154 211 166 210C178 209 190 214 188 226Z"/>
      </g>

      <g class="sq-arm" data-for="idle wave throw think oops">
        <path class="sq-limb" d="M108 146Q94 168 112 186"/><circle class="sq-paw" cx="113" cy="187" r="9"/>
      </g>
      <g class="sq-arm" data-for="idle oops">
        <path class="sq-limb" d="M177 146Q191 168 173 186"/><circle class="sq-paw" cx="172" cy="187" r="9"/>
      </g>

      <g data-for="glide">
        <path d="M143 -84V44" fill="none" stroke="var(--leaf-2)" stroke-width="8" stroke-linecap="round"/>
        <path class="sq-limb" d="M124 66Q124 22 135 0M162 66Q162 18 152 -8"/><circle class="sq-paw" cx="136" cy="-3" r="10"/><circle class="sq-paw" cx="150" cy="-14" r="10"/>
        <g class="sq-leaf">
          <path fill="var(--leaf-1)" d="M20 -84C34 -150 90 -182 143 -182 196 -182 252 -150 266 -84L238 -98 226 -76 199 -95 184 -70 163 -90 143 -66 123 -90 102 -70 87 -95 60 -76 48 -98Z"/>
          <path fill="var(--leaf-2)" d="M143 -182C196 -182 252 -150 266 -84L238 -98 226 -76 199 -95 184 -70 163 -90 143 -66Z"/>
          <path d="M143 -180L102 -72M143 -180L60 -78M143 -180L22 -86M143 -180L184 -72M143 -180L226 -78M143 -180L264 -86M143 -180V-68" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="3" stroke-linecap="round"/>
        </g>
      </g>

      <g class="sq-head">
        <g class="sq-ear sq-ear-l">
          <path fill="var(--sq-deep)" d="M93 26C88 14 91 4 97 -4C99 2 102 4 107 2C107 10 109 16 113 22Z"/>
          <path fill="var(--sq-dark)" d="M101 68C86 54 83 32 92 19C97 12 106 12 113 19C124 29 130 42 130 56Z"/>
          <path fill="var(--sq-blush)" d="M105 59C95 48 93 34 98 27C102 23 107 24 111 29C117 36 120 43 121 52Z"/>
        </g>
        <g class="sq-ear sq-ear-r">
          <path fill="var(--sq-deep)" d="M193 26C198 14 195 4 189 -4C187 2 184 4 179 2C179 10 177 16 173 22Z"/>
          <path fill="var(--sq-fur)" d="M185 68C200 54 203 32 194 19C189 12 180 12 173 19C162 29 156 42 156 56Z"/>
          <path fill="var(--sq-blush)" d="M181 59C191 48 193 34 188 27C184 23 179 24 175 29C169 36 166 43 165 52Z"/>
        </g>
        <path fill="var(--sq-fur)" d="M143 40C180 40 200 64 200 92C200 120 176 135 143 135C110 135 86 120 86 92C86 64 106 40 143 40Z"/>
        <path fill="var(--sq-dark)" opacity=".5" d="M99 62C90 71 86 81 86 92C86 120 110 135 143 135C117 130 98 116 96 92C95 81 96 71 99 62Z"/>
        <path fill="var(--sq-light)" d="M143 40C152 40 160 41 166 44C160 54 150 60 143 60C136 60 126 54 120 44C126 41 134 40 143 40Z"/>
        <path fill="var(--sq-cream)" d="M143 135C114 135 95 123 95 107C95 94 110 90 123 94C133 97 139 92 143 82C147 92 153 97 163 94C176 90 191 94 191 107C191 123 172 135 143 135Z"/>
        <ellipse cx="106" cy="109" rx="9" ry="6" fill="var(--sq-blush)" opacity=".75"/>
        <ellipse cx="180" cy="109" rx="9" ry="6" fill="var(--sq-blush)" opacity=".75"/>

        <g class="sq-eyes">
          <g class="sq-look" data-for="idle wave throw read think oops glide juggle">
            <ellipse cx="120" cy="86" rx="9" ry="11" fill="var(--sq-ink)"/>
            <ellipse cx="166" cy="86" rx="9" ry="11" fill="var(--sq-ink)"/>
            <circle cx="123.500" cy="81.500" r="3.400" fill="#fff"/><circle cx="117" cy="91" r="1.700" fill="#fff"/>
            <circle cx="169.500" cy="81.500" r="3.400" fill="#fff"/><circle cx="163" cy="91" r="1.700" fill="#fff"/>
          </g>
        </g>
        <g data-for="peek">
          <ellipse cx="167" cy="84" rx="9" ry="11" fill="var(--sq-ink)"/><circle cx="164.500" cy="80" r="3.400" fill="#fff"/><circle cx="171" cy="88" r="1.700" fill="#fff"/>
          <path class="sq-line sq-thin" d="M156 66Q167 58 178 65"/>
        </g>
        <g data-for="cheer hold" class="sq-line">
          <path d="M110 89Q120 75 130 89"/><path d="M156 89Q166 75 176 89"/>
        </g>
        <g data-for="oops" class="sq-line sq-thin">
          <path d="M108 71L127 65"/><path d="M178 71L159 65"/>
        </g>
        <g data-for="think" class="sq-line sq-thin">
          <path d="M109 68Q118 62 128 67"/><path d="M156 62Q167 54 178 62"/>
        </g>
        <g data-for="read" class="sq-glasses">
          <circle cx="120" cy="87" r="17"/><circle cx="166" cy="87" r="17"/><path d="M137 84Q143 79 149 84"/>
        </g>

        <path fill="var(--sq-ink)" d="M136.500 98.500H149.500Q152.500 98.500 151 101.500L145.500 107.500Q143 109.500 140.500 107.500L135 101.500Q133.500 98.500 136.500 98.500Z"/>
        <g data-for="idle read hold hide peek">
          <path fill="#fff" stroke="var(--sq-shade)" stroke-width="1" d="M136.500 114H149.500V123Q149.500 125.500 147 125.500H139Q136.500 125.500 136.500 123ZM143 115V125"/>
          <path class="sq-line sq-thin" d="M143 108V113Q136 121 129 114M143 113Q150 121 157 114"/>
        </g>
        <g data-for="wave throw cheer glide juggle">
          <path fill="#8c3320" d="M129 111Q143 117 157 111Q155 130 143 130Q131 130 129 111Z"/>
          <path fill="#fff" d="M137.500 113.700Q143 114.700 148.500 113.700V118Q148.500 119.500 147 119.500H139Q137.500 119.500 137.500 118Z"/>
          <path fill="#f08c78" d="M134.500 124Q143 119.500 151.500 124Q148 130 143 130Q138 130 134.500 124Z"/>
        </g>
        <path data-for="oops" class="sq-line sq-thin" d="M134 119Q143 111 152 119"/>
        <path data-for="think" class="sq-line sq-thin" d="M143 108V112M137 117Q145 113 151 117"/>
      </g>

      <g class="sq-arm sq-arm-wave" data-for="wave">
        <path class="sq-limb" d="M176 150Q206 150 213 114"/><circle class="sq-paw" cx="214" cy="110" r="10.500"/>
      </g>
      <g class="sq-arm sq-arm-throw" data-for="throw">
        <g class="sq-card" data-c="leaf"><rect x="205" y="82" width="34" height="27" rx="5" fill="var(--c)" stroke="#fff" stroke-width="2.500"/><path d="M212 92h20M212 100h12" stroke="var(--c-on)" stroke-width="3" stroke-linecap="round"/></g>
        <path class="sq-limb" d="M176 150Q206 150 213 114"/><circle class="sq-paw" cx="214" cy="110" r="10.500"/>
      </g>
      <g class="sq-arm sq-arm-think" data-for="think">
        <path class="sq-limb" d="M177 148Q192 166 164 143"/><circle class="sq-paw" cx="161" cy="138" r="9"/>
      </g>
      <g class="sq-arm sq-cover" data-for="hide peek">
        <path class="sq-limb-edge" d="M100 166Q78 132 113 98"/><path class="sq-limb" d="M100 166Q78 132 113 98"/><ellipse class="sq-paw" cx="119" cy="86" rx="15.500" ry="13.500" transform="rotate(-20 119 86)"/><path class="sq-toes" d="M113 77l3 7M121 74l1 8M129 76l-2 7"/>
      </g>
      <g class="sq-arm sq-cover" data-for="hide">
        <path class="sq-limb-edge" d="M186 166Q208 132 173 98"/><path class="sq-limb" d="M186 166Q208 132 173 98"/><ellipse class="sq-paw" cx="167" cy="86" rx="15.500" ry="13.500" transform="rotate(20 167 86)"/><path class="sq-toes" d="M173 77l-3 7M165 74l-1 8M157 76l2 7"/>
      </g>
      <g class="sq-arm sq-cover" data-for="peek">
        <path class="sq-limb-edge" d="M186 168Q206 146 183 120"/><path class="sq-limb" d="M186 168Q206 146 183 120"/><ellipse class="sq-paw" cx="177" cy="109" rx="15.500" ry="13.500" transform="rotate(20 177 109)"/><path class="sq-toes" d="M183 100l-3 7M175 97l-1 8M167 99l2 7"/>
      </g>
      <g data-for="cheer juggle">
        <g class="sq-arm sq-arm-up-l"><path class="sq-limb" d="M109 150Q78 146 74 112"/><circle class="sq-paw" cx="73" cy="108" r="10"/></g>
        <g class="sq-arm sq-arm-up-r"><path class="sq-limb" d="M176 150Q207 146 211 112"/><circle class="sq-paw" cx="212" cy="108" r="10"/></g>
      </g>

      <g data-for="read" class="sq-prop">
        <path fill="var(--sq-strap)" d="M88 158L143 170L198 158V207L143 219L88 207Z"/>
        <path fill="#fff" d="M94 156Q122 154 143 167V212Q122 200 94 202Z"/>
        <path fill="#eef3ee" d="M192 156Q164 154 143 167V212Q164 200 192 202Z"/>
        <path d="M103 168Q119 168 134 175M103 178Q119 178 134 185M103 188Q119 188 134 195M183 168Q167 168 152 175M183 178Q167 178 152 185" fill="none" stroke="#b9cdbf" stroke-width="2.600" stroke-linecap="round"/>
        <circle class="sq-paw" cx="92" cy="186" r="10"/><circle class="sq-paw" cx="194" cy="186" r="10"/>
      </g>

      <g data-for="hold" class="sq-prop">
        <path fill="#c98a3c" d="M113 172H173C174 198 160 214 143 220C126 214 112 198 113 172Z"/>
        <path fill="#e0a655" d="M150 172H173C174 194 164 208 152 215C160 202 160 186 150 172Z"/>
        <path fill="#7a4a24" d="M106 172C104 154 122 144 143 144C164 144 182 154 180 172C180 177 176 179 171 179H115C110 179 106 177 106 172Z"/>
        <path d="M143 146Q142 137 149 132" fill="none" stroke="#7a4a24" stroke-width="6" stroke-linecap="round"/>
        <path d="M118 166h.1M132 160h.1M146 166h.1M160 160h.1M168 168h.1" stroke="#a06a39" stroke-width="5" stroke-linecap="round"/>
        <path class="sq-limb" d="M106 150Q96 172 112 186"/><circle class="sq-paw" cx="115" cy="188" r="9.500"/>
        <path class="sq-limb" d="M179 150Q190 172 174 186"/><circle class="sq-paw" cx="171" cy="188" r="9.500"/>
      </g>
    </g>
  </svg>`;

  const RUN = `
  <svg class="sq-art sq-run" viewBox="0 0 260 190" aria-hidden="true" focusable="false">
    <ellipse class="sq-shadow" cx="142" cy="180" rx="68" ry="6"/>
    <g class="sq-run-all">
      <g class="sq-run-tail">
        <path fill="var(--sq-dark)" d="M112 134C70 150 20 130 10 86C2 44 28 6 70 8C96 10 106 28 98 42C86 34 72 42 74 58C78 78 98 86 116 98Z"/>
        <path fill="var(--sq-fur)" d="M112 125C74 137 35 116 26 84C19 53 38 24 68 21C54 34 52 54 60 70C69 90 92 96 112 107Z"/>
        <path fill="var(--sq-light)" d="M98 117C70 120 49 106 43 84C39 66 46 48 57 38C50 56 55 74 66 87C77 99 92 105 106 110Z"/>
      </g>
      <g class="sq-leg sq-leg-bf"><path class="sq-limb-far" d="M122 132Q110 148 124 164"/><path class="sq-foot-far" d="M122 166h14"/></g>
      <g class="sq-leg sq-leg-ff"><path class="sq-limb-far" d="M170 130Q180 146 176 162"/><path class="sq-foot-far" d="M176 164h11"/></g>
      <path fill="var(--sq-fur)" d="M98 116C100 86 140 74 172 84C194 92 200 110 190 126C174 146 124 150 108 142C100 136 97 126 98 116Z"/>
      <path fill="var(--sq-cream)" d="M122 144C142 149 174 145 189 127C194 119 195 111 193 104C182 124 154 136 122 144Z"/>
      <g class="sq-leg sq-leg-bn"><path fill="var(--sq-fur)" d="M97 122C95 100 118 91 133 104C146 117 140 141 122 146C107 149 99 137 97 122Z"/><path class="sq-limb" d="M118 136Q106 152 124 166"/><path class="sq-foot" d="M121 169h17"/></g>
      <g class="sq-leg sq-leg-fn"><path class="sq-limb" d="M176 124Q188 144 182 162"/><path class="sq-foot" d="M182 166h12"/></g>
      <g class="sq-run-head">
        <path fill="var(--sq-deep)" d="M177 28C173 18 176 9 181 3C183 8 187 9 192 7C191 13 193 18 196 23Z"/>
        <path fill="var(--sq-dark)" d="M184 62C172 50 170 32 178 22C184 16 192 17 198 23C207 32 211 43 210 56Z"/>
        <path fill="var(--sq-deep)" d="M202 25C200 14 204 6 210 1C211 6 215 8 220 7C218 13 219 18 221 23Z"/>
        <path fill="var(--sq-fur)" d="M204 58C196 44 196 28 205 20C212 15 219 18 224 25C230 35 231 47 227 59Z"/>
        <path fill="var(--sq-blush)" d="M209 52C204 42 204 33 209 28C213 25 217 28 219 32C223 40 223 47 221 54Z"/>
        <path fill="var(--sq-fur)" d="M168 86C167 58 188 42 212 43C235 44 249 61 251 78C255 85 252 95 242 99C225 107 202 110 187 105C174 101 168 96 168 86Z"/>
        <path fill="var(--sq-cream)" d="M251 78C255 85 252 95 242 99C225 107 202 110 188 105C184 93 202 84 219 87C235 89 245 84 249 73C250 75 251 76 251 78Z"/>
        <ellipse cx="223" cy="71" rx="8" ry="10" fill="var(--sq-ink)"/><circle cx="226.500" cy="67" r="3" fill="#fff"/>
        <ellipse cx="203" cy="94" rx="8" ry="5.500" fill="var(--sq-blush)" opacity=".75"/>
        <path fill="#fff" stroke="var(--sq-shade)" d="M236 97L244 95V102Q244 104 242 104H238Q236 104 236 102Z"/>
        <path class="sq-line sq-thin" d="M249 88Q247 97 237 98Q231 98 228 94"/>
        <ellipse cx="251" cy="80" rx="5.500" ry="4.800" fill="var(--sq-ink)"/>
      </g>
      <path d="M184 104Q192 116 184 132" fill="none" stroke="var(--sq-strap)" stroke-width="5" stroke-linecap="round"/>
    </g>
  </svg>`;

  const SLEEP = `
  <svg class="sq-art sq-sleep" viewBox="0 0 240 170" aria-hidden="true" focusable="false">
    <ellipse class="sq-shadow" cx="122" cy="160" rx="92" ry="7"/>
    <g class="sq-nap">
      <path fill="var(--sq-dark)" d="M34 122C28 76 70 44 122 46C176 48 212 82 210 120C208 148 180 160 122 160C64 160 38 150 34 122Z"/>
      <path fill="var(--sq-fur)" d="M48 118C46 80 82 54 126 56C174 58 206 86 206 118C206 142 178 154 126 154C76 154 50 146 48 118Z"/>
      <g>
        <path fill="var(--sq-deep)" d="M133 48C129 39 131 31 136 25C138 30 141 31 145 29C145 35 147 40 150 45ZM199 48C203 39 201 31 196 25C194 30 191 31 187 29C187 35 185 40 182 45Z"/>
        <path fill="var(--sq-dark)" d="M140 80C129 69 126 53 133 43C138 37 145 37 150 42C159 50 163 61 163 73Z"/>
        <path fill="var(--sq-fur)" d="M192 80C203 69 206 53 199 43C194 37 187 37 182 42C173 50 169 61 169 73Z"/>
        <path fill="var(--sq-blush)" d="M189 73C196 65 198 55 194 50C191 47 187 48 184 51C179 57 177 63 176 70Z"/>
        <path fill="var(--sq-fur)" d="M166 62C198 62 218 82 218 108C218 134 196 148 166 148C136 148 116 134 116 108C116 82 134 62 166 62Z"/>
        <path fill="var(--sq-cream)" d="M168 148C142 148 126 138 126 123C126 111 139 108 150 111C160 114 165 110 168 101C171 110 176 114 186 111C197 108 210 111 210 123C210 138 194 148 168 148Z"/>
        <path class="sq-line" d="M138 104Q147 112 156 104M180 104Q189 112 198 104"/>
        <path fill="var(--sq-ink)" d="M162.500 116H173.500Q176 116 175 118.500L170 124Q168 125.500 166 124L161 118.500Q160 116 162.500 116Z"/>
        <path class="sq-line sq-thin" d="M168 125V128Q163 133 158 129M168 128Q173 133 178 129"/>
        <ellipse cx="136" cy="124" rx="8" ry="5.500" fill="var(--sq-blush)" opacity=".75"/><ellipse cx="200" cy="124" rx="8" ry="5.500" fill="var(--sq-blush)" opacity=".75"/>
      </g>
      <path fill="var(--sq-dark)" d="M40 96C10 112 8 150 48 160C92 168 150 166 184 158C200 154 202 142 188 140C150 144 116 140 92 124C74 110 60 92 40 96Z"/>
      <path fill="var(--sq-light)" d="M42 108C22 122 26 146 54 152C92 160 142 160 176 153C186 150 186 146 178 146C142 150 108 146 84 132C66 120 56 104 42 108Z"/>
    </g>
    <g class="sq-zzz" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
      <path d="M206 50h12l-12 14h12"/><path d="M220 24h9l-9 11h9"/><path d="M212 6h6l-6 7h6"/>
    </g>
  </svg>`;

  /** Markup for the mascot. `className` sizes and places it. */
  Isk.squirrel = function (pose = 'idle', className = '') {
    return `<div class="sq ${className}" data-pose="${pose}" data-keep>${SIT}${RUN}${SLEEP}</div>`;
  };

  const timers = new WeakMap();

  /** Change pose. With `ms`, return to `then` afterwards. */
  Isk.setPose = function (el, pose, ms, then = 'idle') {
    if (!el) return;
    clearTimeout(timers.get(el));
    el.dataset.pose = pose;
    if (ms) timers.set(el, setTimeout(() => { el.dataset.pose = then; }, ms));
  };

  /** One happy hop, used when somebody taps the squirrel. */
  Isk.hop = function (el) {
    if (!el) return;
    el.classList.remove('is-hopping');
    void el.offsetWidth; // restart the animation
    el.classList.add('is-hopping');
    setTimeout(() => el.classList.remove('is-hopping'), 700);
  };

  /** One throw in `ms`: the arm swings up from below and lets go. Returns when the card leaves the paw, in milliseconds. */
  Isk.toss = function (el, ms) {
    const move = (part, steps) => el.querySelector(part).animate(steps, { duration: ms, easing: 'ease-in-out' });
    move('.sq-arm-throw', [{ transform: 'rotate(96deg)' }, { transform: 'rotate(118deg)', offset: 0.2 }, { transform: 'rotate(-20deg)', offset: 0.55 }, { transform: 'rotate(96deg)' }]);
    move('.sq-all', [{ transform: 'none' }, { transform: 'scale(1.04, .95)', offset: 0.2 }, { transform: 'translateY(-9px) scale(.98, 1.04)', offset: 0.52 }, { transform: 'none' }]);
    move('.sq-card', [{ opacity: 1 }, { opacity: 1, offset: 0.46 }, { opacity: 0, offset: 0.47 }, { opacity: 0, offset: 0.9 }, { opacity: 1 }]);
    return ms * 0.46;
  };

  /** Where the paw lets go, on the screen. */
  Isk.pawOf = function (el) {
    const { left, top, width } = el.getBoundingClientRect();
    return { x: left + width * 0.9, y: top + width * 0.42 };
  };

  // Eyes follow the pointer, one update per frame at most.
  let queued = false;
  addEventListener('pointermove', (e) => {
    if (queued || e.pointerType === 'touch') return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      document.querySelectorAll('.sq[data-pose="idle"], .sq[data-pose="wave"]').forEach((el) => {
        const r = el.getBoundingClientRect();
        if (!r.width || r.bottom < 0 || r.top > innerHeight) return;
        const dx = e.clientX - (r.left + r.width * 0.6);
        const dy = e.clientY - (r.top + r.height * 0.36);
        const far = Math.hypot(dx, dy) || 1;
        const pull = Math.min(1, far / 220) * 4;
        el.style.setProperty('--look-x', (dx / far * pull).toFixed(2) + 'px');
        el.style.setProperty('--look-y', (dy / far * pull).toFixed(2) + 'px');
      });
    });
  }, { passive: true });
})(window.Isk = window.Isk || {});
