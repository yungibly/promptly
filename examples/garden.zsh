# Promptly / standalone generative zsh prompt
# Recipe: {"version":11,"seed":"silks/13","style":"compose","palette":"generated","complexity":4,"glyphs":"unicode","label":"","background":"dark","user":true,"pathDepth":0,"widgets":["status","clock"],"info":true,"material":"double","alphabet":"geometric","symmetry":"none","height":1,"density":0.381,"ornamentSeed":"silks/13","engine":"garden","spread":0.53,"fragments":3,"connectivity":0,"weight":0.65,"artSeed":"silks/13","layoutSeed":"silks/13","roleSeed":"silks/13","motifSeed":"silks/13","interactionSeed":"silks/13","fragmentSeeds":{},"colorSeed":"silks/13","colors":["#727764","#a79774","#b3c47e","#d79368","#d5bdff","#ebefe2","#2d3123"],"colorProgram":{"generator":"chromatic-relationships/2","space":"oklch","baseHue":119.748047,"hueSpread":-67.448147,"counter":-178.6154,"chroma":0.094714,"referenceBackground":"#242733","surfaceIndex":6,"roles":[{"role":"quiet","lightness":0.56,"chroma":0.030308,"hue":119.748047,"hex":"#727764"},{"role":"line","lightness":0.68,"chroma":0.052093,"hue":86.023973,"hex":"#a79774"},{"role":"accent1","lightness":0.79,"chroma":0.094714,"hue":119.748047,"hex":"#b3c47e"},{"role":"accent2","lightness":0.72,"chroma":0.100397,"hue":52.2999,"hex":"#d79368"},{"role":"accent3","lightness":0.84,"chroma":0.094642,"hue":301.132647,"hex":"#d5bdff"},{"role":"text","lightness":0.945,"chroma":0.018,"hue":119.748047,"hex":"#ebefe2"},{"role":"surface","lightness":0.305,"chroma":0.025366,"hue":119.748047,"hex":"#2d3123"}]}}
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
  '%F{#d5bdff}%(?.>.%F{#ff8399}!)%f%b%k'
  '%F{#d5bdff}%(?.>.%F{#ff8399}!) %f%b%k'
  '%F{#b3c47e}%6>…>%n%>> %F{#ebefe2}%7<…<%~%<< %F{#d5bdff}%(?.».%F{#ff8399}!) %f%b%k'
  '%F{#a79774}❧%F{#b3c47e}✳ %6>…>%n%>> %B%F{#ebefe2}%10<…<%~%<<%b %F{#d5bdff}%(?.».%F{#ff8399}!) %f%b%k'
  '%F{#afa575}⠳%F{#c79c67}⢤%F{#d5bdff}❁%F{#bebb71}⣀%F{#d3c187}⡤%F{#eac3ab}⠞ %F{#b3c47e}%6>…>%n%>> %B%F{#ebefe2}%9<…<%~%<<%b %F{#d5bdff}%(?.».%F{#ff8399}!) %f%b%k'
  '%F{#afa575}⠳%F{#c79c67}⢤%F{#d5bdff}❁%F{#bebb71}⣀%F{#d3c187}⡤%F{#eac3ab}⠞ %F{#b3c47e}%6>…>%n%>> %B%F{#ebefe2}%10<…<%~%<<%b %F{#d5bdff}%(?.».%F{#ff8399}!) %f%b%k'
  '%F{#afa575}⠳%F{#c79c67}⢤%F{#d5bdff}❁%F{#bebb71}⣀%F{#d3c187}⡤%F{#eac3ab}⠞ %F{#b3c47e}%6>…>%n%>> %B%F{#ebefe2}%14<…<%~%<<%b %F{#d5bdff}%(?.».%F{#ff8399}!) %f%b%k'
  '%F{#afa575}⠳%F{#c79c67}⢤%F{#d5bdff}❁%F{#bebb71}⣀%F{#d3c187}⡤%F{#eac3ab}⠞ %F{#b3c47e}%6>…>%n%>> %B%F{#ebefe2}%18<…<%~%<<%b %F{#d5bdff}%(?.».%F{#ff8399}!) %f%b%k'
  '%F{#afa575}⠳%F{#c79c67}⢤%F{#d5bdff}❁%F{#bebb71}⣀%F{#d3c187}⡤%F{#eac3ab}⠞ %F{#b3c47e}%8>…>%n%>> %B%F{#ebefe2}%21<…<%~%<<%b %F{#d5bdff}%(?.».%F{#ff8399}!) %f%b%k'
)
typeset -ga _promptly_rights=( '' '%(?..  %F{#ff8399}exit %?%f)  %F{#b3c47e}%D{%H:%M}%f' )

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
PS2='%F{#a79774}... %f'
