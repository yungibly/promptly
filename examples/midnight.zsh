# Promptly / standalone generative zsh prompt
# Recipe: {"version":10,"seed":"april/2","style":"compose","palette":"generated","complexity":9,"glyphs":"unicode","label":"","background":"dark","user":true,"pathDepth":0,"widgets":["status","jobs","clock"],"info":true,"material":"dashed","alphabet":"granular","symmetry":"none","height":1,"density":0.478,"ornamentSeed":"april/2","engine":"lunar","spread":0.549,"fragments":7,"connectivity":0,"weight":0.344,"artSeed":"april/2","layoutSeed":"april/2","roleSeed":"april/2","motifSeed":"april/2","interactionSeed":"april/2","fragmentSeeds":{},"colorSeed":"april/2","colors":["#617d63","#7ba671","#6bd67a","#78ba3b","#40ed9d","#e5f0e6","#243425"],"colorProgram":{"generator":"chromatic-relationships/2","space":"oklch","baseHue":146.808064,"hueSpread":-13.769603,"counter":11.168264,"chroma":0.16254,"referenceBackground":"#242733","surfaceIndex":6,"roles":[{"role":"quiet","lightness":0.56,"chroma":0.052013,"hue":146.808064,"hex":"#617d63"},{"role":"line","lightness":0.68,"chroma":0.089397,"hue":139.923262,"hex":"#7ba671"},{"role":"accent1","lightness":0.79,"chroma":0.16254,"hue":146.808064,"hex":"#6bd67a"},{"role":"accent2","lightness":0.72,"chroma":0.172292,"hue":133.038461,"hex":"#78ba3b"},{"role":"accent3","lightness":0.84,"chroma":0.178794,"hue":157.976328,"hex":"#40ed9d"},{"role":"text","lightness":0.945,"chroma":0.018,"hue":146.808064,"hex":"#e5f0e6"},{"role":"surface","lightness":0.305,"chroma":0.033505,"hue":146.808064,"hex":"#243425"}]}}
# Precompiled text; zsh pads the gaps on resize. Undo with promptly_off.
[[ -n ${ZSH_VERSION-} ]] || { printf '%s\n' 'Promptly requires zsh.' >&2; return 1; }

# Retire the renderer when replacing a prompt exported by Promptly < 0.6.
(( ${+functions[_promptly_build]} )) && promptly_off
(( ${+functions[_promptly_detach]} )) && _promptly_detach
if (( ! ${+_promptly_active} )); then
  typeset -ga _promptly_saved=( "$PROMPT" "${RPROMPT-}" "$PS2"
    "$options[promptpercent]" "$options[promptsubst]" "$options[promptbang]" "$options[multibyte]" )
fi
typeset -g _promptly_active=1
unset _promptly_rows
unset -m '_promptly_text<->'

typeset -ga _promptly_frames=(
  '%F{#40ed9d}%(?.>.%F{#ff8399}!)%f%b%k'
  '%F{#40ed9d}%(?.>.%F{#ff8399}!) %f%b%k'
  '%F{#6bd67a}%6>…>%n%>> %F{#e5f0e6}%7<…<%~%<< %F{#40ed9d}%(?.».%F{#ff8399}!) %f%b%k'
  '%F{#6bd67a}%6>…>%n%>> %F{#e5f0e6}%13<…<%~%<< %F{#40ed9d}%(?.».%F{#ff8399}!) %f%b%k'
  '%F{#7ba671}·%F{#6bd67a}◐%F{#40ed9d}· %F{#6bd67a}%7>…>%n%>> %F{#e5f0e6}%9<…<%~%<< %F{#40ed9d}%(?.».%F{#ff8399}!) %f%b%k'
  '%F{#7ba671}·%F{#6bd67a}◐%F{#40ed9d}· %F{#6bd67a}%7>…>%n%>> %F{#e5f0e6}%16<…<%~%<< %F{#40ed9d}%(?.».%F{#ff8399}!) %f%b%k'
  '%F{#7ba671}·%F{#6bd67a}◐%F{#40ed9d}· %F{#6bd67a}%8>…>%n%>>%F{#7ba671} · %F{#e5f0e6}%22<…<%~%<< %F{#40ed9d}%(?.».%F{#ff8399}!) %f%b%k'
  '%F{#40ed9d}✶%F{#82c662}⠴%F{#90d181}⠞ %F{#6bd67a}%8>…>%n%>> %F{#a0db9d}⠛%F{#b2e5b6}⠛%F{#a2e1a7}⠳ %F{#e5f0e6}%16<…<%~%<< %F{#91de99}⠦%F{#7fda8a}⣤%F{#6bd67a}⣤ %F{#40ed9d}%(?.».%F{#ff8399}!) %f%b%k'
)
typeset -ga _promptly_rights=( '' '%(?..  %F{#ff8399}exit %?%f)%(1j.  %F{#78ba3b}%j job%(2j.s.)%f.)  %F{#6bd67a}%D{%H:%M}%f' )

promptly_off() {
  PROMPT=$_promptly_saved[1] RPROMPT=$_promptly_saved[2] PS2=$_promptly_saved[3]
  [[ $_promptly_saved[4] == on ]] && setopt promptpercent || unsetopt promptpercent
  [[ $_promptly_saved[5] == on ]] && setopt promptsubst || unsetopt promptsubst
  [[ $_promptly_saved[6] == on ]] && setopt promptbang || unsetopt promptbang
  [[ $_promptly_saved[7] == on ]] && setopt multibyte || unsetopt multibyte
  unset _promptly_active _promptly_saved _promptly_frames _promptly_rows _promptly_rights _promptly_w
  unset -m '_promptly_text<->'
  unfunction promptly_off
  return 0
}

setopt promptpercent promptsubst multibyte
unsetopt promptbang
PROMPT='${_promptly_frames[$((_promptly_w=(${COLUMNS:-80}<2?1:${COLUMNS:-80}>1001?1000:${COLUMNS:-80}-1),(_promptly_w<=38?(_promptly_w<=26?(_promptly_w<=1?1:2):(_promptly_w<=32?3:4)):(_promptly_w<=54?(_promptly_w<=45?5:6):(_promptly_w<=56?7:8)))))]}'
RPROMPT='${_promptly_rights[$(( ${COLUMNS:-80} >= 48 ? 2 : 1 ))]}'
PS2='%F{#7ba671}... %f'
