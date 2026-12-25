# Promptly / standalone generative zsh prompt
# Recipe: {"version":9,"seed":"quartz/12","style":"compose","palette":"generated","complexity":9,"glyphs":"unicode","label":"","background":"dark","user":true,"pathDepth":0,"widgets":["status","jobs"],"info":true,"material":"double","alphabet":"granular","symmetry":"none","height":1,"density":0.444,"ornamentSeed":"quartz/12","engine":"tiles","spread":0.483,"fragments":5,"connectivity":0,"weight":0.539,"artSeed":"quartz/12","layoutSeed":"quartz/12","roleSeed":"quartz/12","motifSeed":"quartz/12","interactionSeed":"quartz/12","fragmentSeeds":{},"colorSeed":"quartz/12","colors":["#507e7e","#50a6b8","#00d5d6","#00b4ed","#00edb7","#e0f1f1","#193434"],"colorProgram":{"generator":"chromatic-relationships/2","space":"oklch","baseHue":195.743354,"hueSpread":34.326582,"counter":-26.943152,"chroma":0.15793,"referenceBackground":"#242733","surfaceIndex":6,"roles":[{"role":"quiet","lightness":0.56,"chroma":0.050538,"hue":195.743354,"hex":"#507e7e"},{"role":"line","lightness":0.68,"chroma":0.086862,"hue":212.906645,"hex":"#50a6b8"},{"role":"accent1","lightness":0.79,"chroma":0.134658,"hue":195.743354,"hex":"#00d5d6"},{"role":"accent2","lightness":0.72,"chroma":0.14359,"hue":230.069936,"hex":"#00b4ed"},{"role":"accent3","lightness":0.84,"chroma":0.168525,"hue":168.800202,"hex":"#00edb7"},{"role":"text","lightness":0.945,"chroma":0.018,"hue":195.743354,"hex":"#e0f1f1"},{"role":"surface","lightness":0.305,"chroma":0.032952,"hue":195.743354,"hex":"#193434"}]}}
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
  '%F{#00edb7}%(?.>.%F{#ff8399}!)%f%b%k'
  '%F{#00edb7}%(?.>.%F{#ff8399}!) %f%b%k'
  '%F{#00d5d6}%6>…>%n%>> %F{#e0f1f1}%7<…<%~%<< %F{#00edb7}%(?.❯.%F{#ff8399}!) %f%b%k'
  '%F{#50a6b8}╲%F{#00d5d6}╱%F{#00edb7}╲ %F{#00d5d6}%7>…>%n%>> %F{#e0f1f1}%9<…<%~%<< %F{#00edb7}%(?.❯.%F{#ff8399}!) %f%b%k'
  '%F{#00d5d6}%8>…>%n%>> %F{#25c2d2}◢%F{#00d5d6}◤%F{#9ee5e5}◥%F{#00d5d6}◣%F{#25c2d2}◢ %F{#e0f1f1}%20<…<%~%<< %F{#00edb7}%(?.❯.%F{#ff8399}!) %f%b%k'
)
typeset -ga _promptly_rights=( '' '%(?..  %F{#ff8399}exit %?%f)%(1j.  %F{#00b4ed}%j job%(2j.s.)%f.)' )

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
PROMPT='${_promptly_frames[$((_promptly_w=(${COLUMNS:-80}<2?1:${COLUMNS:-80}>1001?1000:${COLUMNS:-80}-1),(_promptly_w<=38?(_promptly_w<=26?(_promptly_w<=1?1:2):3):(_promptly_w<=54?4:5))))]}'
RPROMPT='${_promptly_rights[$(( ${COLUMNS:-80} >= 48 ? 2 : 1 ))]}'
PS2='%F{#50a6b8}... %f'
