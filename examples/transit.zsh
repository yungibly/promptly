# Promptly / standalone generative zsh prompt
# Recipe: {"version":11,"seed":"silks/16","style":"compose","palette":"generated","complexity":7,"glyphs":"unicode","label":"","background":"dark","user":true,"pathDepth":0,"widgets":["status","clock12"],"info":true,"material":"rounded","alphabet":"granular","symmetry":"none","height":1,"density":0.51,"ornamentSeed":"silks/16","engine":"transit","spread":0.803,"fragments":4,"connectivity":0,"weight":0.632,"artSeed":"silks/16","layoutSeed":"silks/16","roleSeed":"silks/16","motifSeed":"silks/16","interactionSeed":"silks/16","fragmentSeeds":{},"colorSeed":"silks/16","colors":["#7a6e8b","#8995ca","#cda5ff","#3dadfd","#ffb2bf","#efeaf7","#322b3c"],"colorProgram":{"generator":"chromatic-relationships/2","space":"oklch","baseHue":303.885297,"hueSpread":-59.304114,"counter":63.923966,"chroma":0.144938,"referenceBackground":"#242733","surfaceIndex":6,"roles":[{"role":"quiet","lightness":0.56,"chroma":0.04638,"hue":303.885297,"hex":"#7a6e8b"},{"role":"line","lightness":0.68,"chroma":0.079716,"hue":274.23324,"hex":"#8995ca"},{"role":"accent1","lightness":0.79,"chroma":0.131262,"hue":303.885297,"hex":"#cda5ff"},{"role":"accent2","lightness":0.72,"chroma":0.153635,"hue":244.581183,"hex":"#3dadfd"},{"role":"accent3","lightness":0.84,"chroma":0.091144,"hue":7.809263,"hex":"#ffb2bf"},{"role":"text","lightness":0.945,"chroma":0.018,"hue":303.885297,"hex":"#efeaf7"},{"role":"surface","lightness":0.305,"chroma":0.031393,"hue":303.885297,"hex":"#322b3c"}]}}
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
  '%F{#ffb2bf}%(?.>.%F{#ff8399}!)%f%b%k'
  '%F{#ffb2bf}%(?.>.%F{#ff8399}!) %f%b%k'
  '%F{#cda5ff}%6>…>%n%>> %F{#efeaf7}%7<…<%~%<< %F{#ffb2bf}%(?.❯.%F{#ff8399}!) %f%b%k'
  '%F{#8995ca}─%F{#cda5ff}○ %B%F{#efeaf7}%10<…<%~%<<%b %F{#cda5ff}%6>…>%n%>> %F{#ffb2bf}%(?.❯.%F{#ff8399}!) %f%b%k'
  '%F{#8995ca}─%F{#cda5ff}○%F{#ffb2bf}─ %B%F{#efeaf7}%12<…<%~%<<%b %F{#cda5ff}%6>…>%n%>> %F{#ffb2bf}%(?.❯.%F{#ff8399}!) %f%b%k'
  '%K{#cda5ff}%F{#322b3c}●%K{#3dadfd}═%k %B%F{#efeaf7}%8<…<%~%<<%b %K{#3dadfd}%F{#322b3c}●%K{#cda5ff}─ %6>…>%n%>> ─%K{#3dadfd}●%k %F{#ffb2bf}%(?.❯.%F{#ff8399}!) %f%b%k'
  '%K{#cda5ff}%F{#322b3c}●%K{#3dadfd}═%k %B%F{#efeaf7}%12<…<%~%<<%b %K{#3dadfd}%F{#322b3c}●%K{#cda5ff}─ %6>…>%n%>> ─%K{#3dadfd}●%k %F{#ffb2bf}%(?.❯.%F{#ff8399}!) %f%b%k'
  '%K{#cda5ff}%F{#322b3c}●%K{#3dadfd}═%k %B%F{#efeaf7}%16<…<%~%<<%b %K{#3dadfd}%F{#322b3c}●%K{#cda5ff}─ %6>…>%n%>> ─%K{#3dadfd}●%k %F{#ffb2bf}%(?.❯.%F{#ff8399}!) %f%b%k'
  '%K{#cda5ff}%F{#322b3c}●%K{#3dadfd}═%k %B%F{#efeaf7}%19<…<%~%<<%b %K{#3dadfd}%F{#322b3c}●%K{#cda5ff}─ %8>…>%n%>> ─%K{#3dadfd}●%k %F{#ffb2bf}%(?.❯.%F{#ff8399}!) %f%b%k'
)
typeset -ga _promptly_rights=( '' '%(?..  %F{#ff8399}exit %?%f)  %F{#cda5ff}%D{%I:%M %p}%f' )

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
RPROMPT='${_promptly_rights[COLUMNS>=48?2:1]}'
PS2='%F{#8995ca}... %f'
