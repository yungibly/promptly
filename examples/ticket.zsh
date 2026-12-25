# Promptly / standalone generative zsh prompt
# Recipe: {"version":11,"seed":"design/12","style":"compose","palette":"generated","complexity":2,"glyphs":"unicode","label":"","background":"dark","user":true,"pathDepth":0,"widgets":["status","jobs"],"info":true,"material":"double","alphabet":"geometric","symmetry":"none","height":1,"density":0.301,"ornamentSeed":"design/12","engine":"ticket","spread":0.62,"fragments":1,"connectivity":0.37,"weight":0.618,"artSeed":"design/12","layoutSeed":"design/12","roleSeed":"design/12","motifSeed":"design/12","interactionSeed":"design/12","fragmentSeeds":{},"colorSeed":"design/12","colors":["#856b7f","#b986a7","#f097de","#e57cb6","#ffa6fc","#f5e9f2","#392935"],"colorProgram":{"generator":"chromatic-relationships/2","space":"oklch","baseHue":334.408018,"hueSpread":12.510863,"counter":-6.272532,"chroma":0.138351,"referenceBackground":"#242733","surfaceIndex":6,"roles":[{"role":"quiet","lightness":0.56,"chroma":0.044272,"hue":334.408018,"hex":"#856b7f"},{"role":"line","lightness":0.68,"chroma":0.076093,"hue":340.66345,"hex":"#b986a7"},{"role":"accent1","lightness":0.79,"chroma":0.138351,"hue":334.408018,"hex":"#f097de"},{"role":"accent2","lightness":0.72,"chroma":0.146652,"hue":346.918881,"hex":"#e57cb6"},{"role":"accent3","lightness":0.84,"chroma":0.149947,"hue":328.135486,"hex":"#ffa6fc"},{"role":"text","lightness":0.945,"chroma":0.018,"hue":334.408018,"hex":"#f5e9f2"},{"role":"surface","lightness":0.305,"chroma":0.030602,"hue":334.408018,"hex":"#392935"}]}}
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
  '%F{#ffa6fc}%(?.>.%F{#ff8399}!)%f%b%k'
  '%F{#ffa6fc}%(?.>.%F{#ff8399}!) %f%b%k'
  '%F{#f097de}%6>…>%n%>> %F{#f5e9f2}%7<…<%~%<< %F{#ffa6fc}%(?.❯.%F{#ff8399}!) %f%b%k'
  '%F{#b986a7}▖%F{#f097de}┆ %B%F{#f5e9f2}%10<…<%~%<<%b %F{#f097de}%6>…>%n%>> %F{#ffa6fc}%(?.❯.%F{#ff8399}!) %f%b%k'
  '%K{#4f3649}%F{#f097de}││▌%K{#f5c7ea}%F{#f5c7ea} %B%F{#392935}%9<…<%~%<<%b%K{#f5c7ea}%F{#f5c7ea} %k %K{#f5c7ea} %F{#543f4f}%6>…>%n%>>%F{#f5c7ea} %k %F{#ffa6fc}%(?.❯.%F{#ff8399}!) %f%b%k'
  '%K{#4f3649}%F{#f097de}││▌%K{#f5c7ea}%F{#f5c7ea} %B%F{#392935}%10<…<%~%<<%b%K{#f5c7ea}%F{#f5c7ea} %k %K{#f5c7ea} %F{#543f4f}%6>…>%n%>>%F{#f5c7ea} %k %F{#ffa6fc}%(?.❯.%F{#ff8399}!) %f%b%k'
  '%K{#4f3649}%F{#f097de}││▌%K{#f5c7ea}%F{#f5c7ea} %B%F{#392935}%14<…<%~%<<%b%K{#f5c7ea}%F{#f5c7ea} %k %K{#f5c7ea} %F{#543f4f}%6>…>%n%>>%F{#f5c7ea} %k %F{#ffa6fc}%(?.❯.%F{#ff8399}!) %f%b%k'
  '%K{#4f3649}%F{#f097de}││▌%K{#f5c7ea}%F{#f5c7ea} %B%F{#392935}%18<…<%~%<<%b%K{#f5c7ea}%F{#f5c7ea} %k %K{#f5c7ea} %F{#543f4f}%6>…>%n%>>%F{#f5c7ea} %k %F{#ffa6fc}%(?.❯.%F{#ff8399}!) %f%b%k'
  '%K{#4f3649}%F{#f097de}││▌%K{#f5c7ea}%F{#f5c7ea} %B%F{#392935}%21<…<%~%<<%b%K{#f5c7ea}%F{#f5c7ea} %k %K{#f5c7ea} %F{#543f4f}%8>…>%n%>>%F{#f5c7ea} %k %F{#ffa6fc}%(?.❯.%F{#ff8399}!) %f%b%k'
)
typeset -ga _promptly_rights=( '' '%(?..  %F{#ff8399}exit %?%f)%(1j.  %F{#e57cb6}%j job%(2j.s.)%f.)' )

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
PS2='%F{#b986a7}... %f'
