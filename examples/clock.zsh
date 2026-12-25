# Promptly / standalone generative zsh prompt
# Recipe: {"version":9,"seed":"spore","style":"compose","palette":"generated","complexity":10,"glyphs":"unicode","label":"","background":"dark","user":true,"pathDepth":0,"widgets":["status","jobs","clock"],"info":true,"material":"double","alphabet":"granular","symmetry":"none","height":1,"density":0.353,"ornamentSeed":"spore","engine":"network","weight":0.45,"artSeed":"spore","layoutSeed":"spore","roleSeed":"spore","motifSeed":"spore","interactionSeed":"spore","fragmentSeeds":{},"colorSeed":"spore","colors":["#75708f","#8795cb","#bcadff","#59a8ff","#ffa7f7","#edebf8","#2f2c3e"],"colorProgram":{"generator":"chromatic-relationships/2","space":"oklch","baseHue":292.155662,"hueSpread":-39.489412,"counter":37.967609,"chroma":0.148777,"referenceBackground":"#242733","surfaceIndex":6,"roles":[{"role":"quiet","lightness":0.56,"chroma":0.047609,"hue":292.155662,"hex":"#75708f"},{"role":"line","lightness":0.68,"chroma":0.081827,"hue":272.410956,"hex":"#8795cb"},{"role":"accent1","lightness":0.79,"chroma":0.116201,"hue":292.155662,"hex":"#bcadff"},{"role":"accent2","lightness":0.72,"chroma":0.14943,"hue":252.66625,"hex":"#59a8ff"},{"role":"accent3","lightness":0.84,"chroma":0.143443,"hue":330.123271,"hex":"#ffa7f7"},{"role":"text","lightness":0.945,"chroma":0.018,"hue":292.155662,"hex":"#edebf8"},{"role":"surface","lightness":0.305,"chroma":0.031853,"hue":292.155662,"hex":"#2f2c3e"}]}}
# Precompiled text; zsh pads the gaps on resize. Undo with promptly_off.
[[ -n ${ZSH_VERSION-} ]] || { printf '%s\n' 'Promptly requires zsh.' >&2; return 1; }

# Retire the renderer when replacing a prompt exported by Promptly < 0.6.
(( ${+functions[_promptly_build]} )) && promptly_off
if (( ! ${+_promptly_active} )); then
  typeset -ga _promptly_saved=( "$PROMPT" "$RPROMPT" "$PS2"
    "$options[promptpercent]" "$options[promptsubst]" "$options[promptbang]" "$options[multibyte]" )
fi
typeset -g _promptly_active=1
unset _promptly_rows
unset -m '_promptly_text<->'

typeset -ga _promptly_frames=(
  '%F{#ffa7f7}%(?.>.%F{#ff8399}!)%f%b%k'
  '%F{#ffa7f7}%(?.>.%F{#ff8399}!) %f%b%k'
  '%F{#bcadff}%6>…>%n%>> %F{#edebf8}%7<…<%~%<< %F{#ffa7f7}%(?.▸.%F{#ff8399}!) %f%b%k'
  '%F{#8795cb}╶%F{#bcadff}┬%F{#ffa7f7}╴ %F{#bcadff}%7>…>%n%>> %F{#edebf8}%9<…<%~%<< %F{#ffa7f7}%(?.▸.%F{#ff8399}!) %f%b%k'
  '%F{#8795cb}╶%F{#bcadff}┬%F{#ffa7f7}╴ %F{#bcadff}%8>…>%n%>>%F{#8795cb} · %F{#edebf8}%22<…<%~%<< %F{#ffa7f7}%(?.▸.%F{#ff8399}!) %f%b%k'
  '%F{#bcadff}%8>…>%n%>>%F{#8795cb} › %F{#edebf8}%16<…<%~%<< %F{#ffa7f7}◆%F{#8795cb}═%F{#bcadff}◆%F{#8795cb}═%F{#bcadff}◆%F{#8795cb}═══%F{#ffa7f7}◆ %(?.▸.%F{#ff8399}!) %f%b%k'
)
typeset -ga _promptly_rights=( '' '%(?..  %F{#ff8399}exit %?%f)%(1j.  %F{#59a8ff}%j job%(2j.s.)%f.)  %F{#bcadff}%D{%H:%M}%f' )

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
PROMPT='${_promptly_frames[$((_promptly_w=(${COLUMNS:-80}<2?1:${COLUMNS:-80}>1001?1000:${COLUMNS:-80}-1),(_promptly_w<=38?(_promptly_w<=26?(_promptly_w<=1?1:2):3):(_promptly_w<=56?(_promptly_w<=54?4:5):6))))]}'
RPROMPT='${_promptly_rights[$(( ${COLUMNS:-80} >= 48 ? 2 : 1 ))]}'
PS2='%F{#8795cb}... %f'
