# Promptly / standalone generative zsh prompt
# Recipe: {"version":9,"seed":"leaf","style":"compose","palette":"generated","complexity":8,"glyphs":"unicode","label":"","background":"dark","user":false,"pathDepth":1,"widgets":["status","clock12"],"info":true,"material":"heavy","alphabet":"granular","symmetry":"none","height":1,"density":0.419,"ornamentSeed":"leaf","engine":"tiles","spread":0.744,"fragments":7,"connectivity":0,"weight":0.812,"artSeed":"leaf","layoutSeed":"leaf","roleSeed":"leaf","motifSeed":"leaf","interactionSeed":"leaf","fragmentSeeds":{},"colorSeed":"leaf","colors":["#74775d","#7ba484","#bbc364","#00bdb4","#c9c2ff","#eceee1","#2f3120"],"colorProgram":{"generator":"chromatic-relationships/2","space":"oklch","baseHue":113.012555,"hueSpread":75.997823,"counter":176.378762,"chroma":0.119455,"referenceBackground":"#242733","surfaceIndex":6,"roles":[{"role":"quiet","lightness":0.56,"chroma":0.038226,"hue":113.012555,"hex":"#74775d"},{"role":"line","lightness":0.68,"chroma":0.0657,"hue":151.011466,"hex":"#7ba484"},{"role":"accent1","lightness":0.79,"chroma":0.119455,"hue":113.012555,"hex":"#bbc364"},{"role":"accent2","lightness":0.72,"chroma":0.124745,"hue":189.010378,"hex":"#00bdb4"},{"role":"accent3","lightness":0.84,"chroma":0.084923,"hue":289.391317,"hex":"#c9c2ff"},{"role":"text","lightness":0.945,"chroma":0.018,"hue":113.012555,"hex":"#eceee1"},{"role":"surface","lightness":0.305,"chroma":0.028335,"hue":113.012555,"hex":"#2f3120"}]}}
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
  '%F{#c9c2ff}%(?.>.%F{#ff8399}!)%f%b%k'
  '%F{#c9c2ff}%(?.>.%F{#ff8399}!) %f%b%k'
  '%F{#eceee1}%14<…<%1~%<< %F{#c9c2ff}%(?.».%F{#ff8399}!) %f%b%k'
  '%F{#7ba484}╱%F{#bbc364}╲%F{#c9c2ff}╱ %F{#eceee1}%17<…<%1~%<< %F{#c9c2ff}%(?.».%F{#ff8399}!) %f%b%k'
  '%F{#88bb7d}◢%F{#c1c977}◣◥%F{#88bb7d}◤ %K{#bbc364}%F{#2f3120} %21<…<%1~%<< %k %F{#c9c2ff}%(?.».%F{#ff8399}!) %f%b%k'
)
typeset -ga _promptly_rights=( '' '%(?..  %F{#ff8399}exit %?%f)  %F{#bbc364}%D{%I:%M %p}%f' )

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
PROMPT='${_promptly_frames[$((_promptly_w=(${COLUMNS:-80}<2?1:${COLUMNS:-80}>1001?1000:${COLUMNS:-80}-1),(_promptly_w<=38?(_promptly_w<=26?(_promptly_w<=1?1:2):3):(_promptly_w<=47?4:5))))]}'
RPROMPT='${_promptly_rights[$(( ${COLUMNS:-80} >= 48 ? 2 : 1 ))]}'
PS2='%F{#7ba484}... %f'
