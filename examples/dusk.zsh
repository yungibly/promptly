# Promptly / standalone generative zsh prompt
# Recipe: {"version":9,"seed":"quartz/5","style":"compose","palette":"generated","complexity":8,"glyphs":"unicode","label":"","background":"dark","user":true,"pathDepth":0,"widgets":["status","clock12"],"info":true,"material":"square","alphabet":"geometric","symmetry":"mirror","height":1,"density":0.336,"ornamentSeed":"quartz/5","engine":"surface","spread":0.791,"fragments":1,"connectivity":0.141,"weight":0.753,"artSeed":"quartz/5","layoutSeed":"quartz/5","roleSeed":"quartz/5","motifSeed":"quartz/5","interactionSeed":"quartz/5","fragmentSeeds":{},"colorSeed":"quartz/5","colors":["#66768b","#8f95c1","#8bbeff","#b590e5","#ffb890","#e5eef9","#26303d"],"colorProgram":{"generator":"chromatic-relationships/2","space":"oklch","baseHue":255.34812,"hueSpread":47.710634,"counter":155.091916,"chroma":0.118393,"referenceBackground":"#242733","surfaceIndex":6,"roles":[{"role":"quiet","lightness":0.56,"chroma":0.037886,"hue":255.34812,"hex":"#66768b"},{"role":"line","lightness":0.68,"chroma":0.065116,"hue":279.203437,"hex":"#8f95c1"},{"role":"accent1","lightness":0.79,"chroma":0.107885,"hue":255.34812,"hex":"#8bbeff"},{"role":"accent2","lightness":0.72,"chroma":0.125497,"hue":303.058754,"hex":"#b590e5"},{"role":"accent3","lightness":0.84,"chroma":0.098273,"hue":50.440036,"hex":"#ffb890"},{"role":"text","lightness":0.945,"chroma":0.018,"hue":255.34812,"hex":"#e5eef9"},{"role":"surface","lightness":0.305,"chroma":0.028207,"hue":255.34812,"hex":"#26303d"}]}}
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
  '%F{#ffb890}%(?.>.%F{#ff8399}!)%f%b%k'
  '%F{#ffb890}%(?.>.%F{#ff8399}!) %f%b%k'
  '%F{#8bbeff}%6>…>%n%>> %F{#e5eef9}%7<…<%~%<< %F{#ffb890}%(?.❯.%F{#ff8399}!) %f%b%k'
  '%F{#8f95c1}▌%F{#8bbeff}▌ %7>…>%n%>> %F{#e5eef9}%10<…<%~%<< %F{#ffb890}%(?.❯.%F{#ff8399}!) %f%b%k'
  '%F{#37435d}░%K{#37435d}%F{#ffffff} %F{#e5eef9}%17<…<%~%<<%F{#ffffff} %F{#bdc5d5}·%F{#ffffff} %F{#afb4d5}%8>…>%n%>>%F{#ffffff} %k%F{#37435d}░ %F{#ffb890}%(?.❯.%F{#ff8399}!) %f%b%k'
)
typeset -ga _promptly_rights=( '' '%(?..  %F{#ff8399}exit %?%f)  %F{#8bbeff}%D{%I:%M %p}%f' )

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
PS2='%F{#8f95c1}... %f'
