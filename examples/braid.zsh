# Promptly / standalone generative zsh prompt
# Recipe: {"version":10,"seed":"april/5","style":"compose","palette":"generated","complexity":4,"glyphs":"unicode","label":"","background":"dark","user":true,"pathDepth":0,"widgets":["status","jobs"],"info":true,"material":"dashed","alphabet":"geometric","symmetry":"none","height":1,"density":0.386,"ornamentSeed":"april/5","engine":"weave","spread":0.964,"fragments":7,"connectivity":0.288,"weight":0.794,"artSeed":"april/5","layoutSeed":"april/5","roleSeed":"april/5","motifSeed":"april/5","interactionSeed":"april/5","fragmentSeeds":{},"colorSeed":"april/5","colors":["#5a7a86","#61a5aa","#45ccf5","#00bea9","#96d2ff","#e1f0f6","#1e323a"],"colorProgram":{"generator":"chromatic-relationships/2","space":"oklch","baseHue":222.171959,"hueSpread":-41.182284,"counter":19.124849,"chroma":0.126936,"referenceBackground":"#242733","surfaceIndex":6,"roles":[{"role":"quiet","lightness":0.56,"chroma":0.040619,"hue":222.171959,"hex":"#5a7a86"},{"role":"line","lightness":0.68,"chroma":0.069815,"hue":201.580817,"hex":"#61a5aa"},{"role":"accent1","lightness":0.79,"chroma":0.126936,"hue":222.171959,"hex":"#45ccf5"},{"role":"accent2","lightness":0.72,"chroma":0.129784,"hue":180.989675,"hex":"#00bea9"},{"role":"accent3","lightness":0.84,"chroma":0.087844,"hue":241.296808,"hex":"#96d2ff"},{"role":"text","lightness":0.945,"chroma":0.018,"hue":222.171959,"hex":"#e1f0f6"},{"role":"surface","lightness":0.305,"chroma":0.029232,"hue":222.171959,"hex":"#1e323a"}]}}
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
  '%F{#96d2ff}%(?.>.%F{#ff8399}!)%f%b%k'
  '%F{#96d2ff}%(?.>.%F{#ff8399}!) %f%b%k'
  '%F{#45ccf5}%6>…>%n%>> %F{#e1f0f6}%7<…<%~%<< %F{#96d2ff}%(?.❯.%F{#ff8399}!) %f%b%k'
  '%F{#45ccf5}%6>…>%n%>> %F{#e1f0f6}%13<…<%~%<< %F{#96d2ff}%(?.❯.%F{#ff8399}!) %f%b%k'
  '%F{#61a5aa}╳%F{#45ccf5}╱%F{#96d2ff}╳ %F{#45ccf5}%7>…>%n%>> %F{#e1f0f6}%9<…<%~%<< %F{#96d2ff}%(?.❯.%F{#ff8399}!) %f%b%k'
  '%F{#61a5aa}╳%F{#45ccf5}╱%F{#96d2ff}╳ %F{#45ccf5}%7>…>%n%>> %F{#e1f0f6}%16<…<%~%<< %F{#96d2ff}%(?.❯.%F{#ff8399}!) %f%b%k'
  '%F{#61a5aa}╳%F{#45ccf5}╱%F{#96d2ff}╳ %F{#45ccf5}%8>…>%n%>>%F{#61a5aa} · %F{#e1f0f6}%22<…<%~%<< %F{#96d2ff}%(?.❯.%F{#ff8399}!) %f%b%k'
  '%K{#1e323a}%F{#e1f0f6} %F{#45ccf5}%8>…>%n%>>%F{#e1f0f6} %K{#205b65}%F{#96d2ff}▚%K{#187b80}%F{#7cd7f6}▄%K{#205b65}%F{#96d2ff}▞%K{#187b80}%F{#a5e1f6}▀%K{#205b65}%F{#96d2ff}▚%K{#187b80}%F{#66d0d7}▄%K{#205b65}%F{#96d2ff}▞%K{#1e323a}%F{#e1f0f6} %18<…<%~%<< %k %F{#96d2ff}%(?.❯.%F{#ff8399}!) %f%b%k'
)
typeset -ga _promptly_rights=( '' '%(?..  %F{#ff8399}exit %?%f)%(1j.  %F{#00bea9}%j job%(2j.s.)%f.)' )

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
PS2='%F{#61a5aa}... %f'
