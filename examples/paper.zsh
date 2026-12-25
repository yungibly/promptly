# Promptly / standalone generative zsh prompt
# Recipe: {"version":11,"seed":"design/23","style":"compose","palette":"generated","complexity":4,"glyphs":"unicode","label":"","background":"dark","user":true,"pathDepth":0,"widgets":["status","date","clock"],"info":true,"material":"dashed","alphabet":"granular","symmetry":"mirror","height":1,"density":0.51,"ornamentSeed":"design/23","engine":"surface","spread":0.243,"fragments":1,"connectivity":0.368,"weight":0.751,"artSeed":"design/23","layoutSeed":"design/23","roleSeed":"design/23","motifSeed":"design/23","interactionSeed":"design/23","fragmentSeeds":{},"colorSeed":"design/23","colors":["#597a8a","#59a6b3","#45caff","#00bdb7","#b2caff","#e1eff7","#1e323c"],"colorProgram":{"generator":"chromatic-relationships/2","space":"oklch","baseHue":228.824355,"hueSpread":-38.059604,"counter":36.57184,"chroma":0.141309,"referenceBackground":"#242733","surfaceIndex":6,"roles":[{"role":"quiet","lightness":0.56,"chroma":0.045219,"hue":228.824355,"hex":"#597a8a"},{"role":"line","lightness":0.68,"chroma":0.07772,"hue":209.794553,"hex":"#59a6b3"},{"role":"accent1","lightness":0.79,"chroma":0.134968,"hue":228.824355,"hex":"#45caff"},{"role":"accent2","lightness":0.72,"chroma":0.124035,"hue":190.764751,"hex":"#00bdb7"},{"role":"accent3","lightness":0.84,"chroma":0.078858,"hue":265.396195,"hex":"#b2caff"},{"role":"text","lightness":0.945,"chroma":0.018,"hue":228.824355,"hex":"#e1eff7"},{"role":"surface","lightness":0.305,"chroma":0.030957,"hue":228.824355,"hex":"#1e323c"}]}}
# Precompiled text; zsh pads the gaps on resize. Undo with promptly_off.
[[ -n ${ZSH_VERSION-} ]] || { printf '%s\n' 'Promptly requires zsh.' >&2; return 1; }

[[ ! -o ksharrays ]] || { print -u2 'Promptly requires native zsh indexing. Run unsetopt ksharrays first.'; return 1; }
(( ${+COLUMNS} )) || COLUMNS=80
# Retire the renderer when replacing a prompt exported by Promptly < 0.6.
(( ${+functions[_promptly_build]} )) && promptly_off
(( ${+functions[_promptly_detach]} )) && _promptly_detach
if (( ! ${+_promptly_active} )); then
  typeset -ga _promptly_saved=( "${PROMPT-}" "${RPROMPT-}" "${PS2-}"
    "$options[promptpercent]" "$options[promptsubst]" "$options[promptbang]" "$options[multibyte]" )
fi
typeset -g _promptly_active=1
unset _promptly_rows
unset -m '_promptly_text<->' || true

typeset -ga _promptly_frames=(
  '%F{#b2caff}%(?.>.%F{#ff8399}!)%f%b%k'
  '%F{#b2caff}%(?.>.%F{#ff8399}!) %f%b%k'
  '%F{#45caff}%6>…>%n%>> %F{#e1eff7}%7<…<%~%<< %F{#b2caff}%(?.›.%F{#ff8399}!) %f%b%k'
  '%F{#59a6b3}▐%F{#45caff}▌ %6>…>%n%>> %B%F{#e1eff7}%10<…<%~%<<%b %F{#b2caff}%(?.›.%F{#ff8399}!) %f%b%k'
  '%F{#45caff}◥%K{#45caff} %F{#264858}%6>…>%n%>>%F{#45caff} %k %K{#45caff} %B%F{#1e323c}%10<…<%~%<<%b%K{#45caff}%F{#45caff} %k◤ %F{#b2caff}%(?.›.%F{#ff8399}!) %f%b%k'
  '%F{#45caff}◥%K{#45caff} %F{#264858}%6>…>%n%>>%F{#45caff} %k %K{#45caff} %B%F{#1e323c}%11<…<%~%<<%b%K{#45caff}%F{#45caff} %k◤ %F{#b2caff}%(?.›.%F{#ff8399}!) %f%b%k'
  '%F{#45caff}◥%K{#45caff} %F{#264858}%6>…>%n%>>%F{#45caff} %k %K{#45caff} %B%F{#1e323c}%15<…<%~%<<%b%K{#45caff}%F{#45caff} %k◤ %F{#b2caff}%(?.›.%F{#ff8399}!) %f%b%k'
  '%F{#45caff}◥%K{#45caff} %F{#264858}%6>…>%n%>>%F{#45caff} %k %K{#45caff} %B%F{#1e323c}%19<…<%~%<<%b%K{#45caff}%F{#45caff} %k◤ %F{#b2caff}%(?.›.%F{#ff8399}!) %f%b%k'
  '%F{#45caff}◥%K{#45caff} %F{#264858}%8>…>%n%>>%F{#45caff} %k %K{#45caff} %B%F{#1e323c}%22<…<%~%<<%b%K{#45caff}%F{#45caff} %k◤ %F{#b2caff}%(?.›.%F{#ff8399}!) %f%b%k'
)
typeset -ga _promptly_rights=( '' '%(?..  %F{#ff8399}exit %?%f)' '  %F{#45caff}%D{%m-%d}%f' '  %F{#45caff}%D{%H:%M}%f' )

promptly_off() {
  PROMPT=$_promptly_saved[1] RPROMPT=$_promptly_saved[2] PS2=$_promptly_saved[3]
  [[ $_promptly_saved[4] == on ]] && setopt promptpercent || unsetopt promptpercent
  [[ $_promptly_saved[5] == on ]] && setopt promptsubst || unsetopt promptsubst
  [[ $_promptly_saved[6] == on ]] && setopt promptbang || unsetopt promptbang
  [[ $_promptly_saved[7] == on ]] && setopt multibyte || unsetopt multibyte
  unset _promptly_active _promptly_saved _promptly_frames _promptly_rows _promptly_rights _promptly_w
  unset -m '_promptly_text<->' || true
  unfunction promptly_off
  return 0
}

setopt promptpercent promptsubst multibyte
unsetopt promptbang
PROMPT='${_promptly_frames[(COLUMNS<=39?(COLUMNS<=33?(COLUMNS<=27?(COLUMNS<=2?1:2):3):(COLUMNS<=36?4:5)):(COLUMNS<=52?(COLUMNS<=46?6:7):(COLUMNS<=57?8:9)))]}'
RPROMPT='${_promptly_rights[COLUMNS>=48?2:1]}${_promptly_rights[COLUMNS>=66?3:1]}${_promptly_rights[COLUMNS>=59?4:1]}'
PS2='%F{#59a6b3}... %f'
