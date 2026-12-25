# Promptly / standalone generative zsh prompt
# Recipe: {"version":9,"seed":"quartz/10","style":"compose","palette":"generated","complexity":4,"glyphs":"unicode","label":"","background":"light","user":true,"pathDepth":0,"widgets":["status","jobs"],"info":true,"material":"square","alphabet":"granular","symmetry":"none","height":1,"density":0.395,"ornamentSeed":"quartz/10","engine":"field","spread":0.479,"fragments":12,"connectivity":0,"weight":0.42,"artSeed":"quartz/10","layoutSeed":"quartz/10","roleSeed":"quartz/10","motifSeed":"quartz/10","interactionSeed":"quartz/10","fragmentSeeds":{},"colorSeed":"quartz/10","colors":["#7c9285","#477b77","#166b44","#005266","#734c8f","#222c25","#d9ece0"],"colorProgram":{"generator":"chromatic-relationships/2","space":"oklch","baseHue":157.638137,"hueSpread":64.379014,"counter":152.049713,"chroma":0.101427,"referenceBackground":"#f7f6f2","surfaceIndex":6,"roles":[{"role":"quiet","lightness":0.64,"chroma":0.032457,"hue":157.638137,"hex":"#7c9285"},{"role":"line","lightness":0.545,"chroma":0.055785,"hue":189.827644,"hex":"#477b77"},{"role":"accent1","lightness":0.47,"chroma":0.101427,"hue":157.638137,"hex":"#166b44"},{"role":"accent2","lightness":0.405,"chroma":0.074842,"hue":222.017151,"hex":"#005266"},{"role":"accent3","lightness":0.49,"chroma":0.11157,"hue":309.68785,"hex":"#734c8f"},{"role":"text","lightness":0.28,"chroma":0.018,"hue":157.638137,"hex":"#222c25"},{"role":"surface","lightness":0.925,"chroma":0.026171,"hue":157.638137,"hex":"#d9ece0"}]}}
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
  '%F{#734c8f}%(?.>.%F{#ad1743}!)%f%b%k'
  '%F{#734c8f}%(?.>.%F{#ad1743}!) %f%b%k'
  '%F{#166b44}%6>…>%n%>> %F{#222c25}%7<…<%~%<< %F{#734c8f}%(?.».%F{#ad1743}!) %f%b%k'
  '%F{#477b77}▃%F{#166b44}▆%F{#734c8f}▇ %F{#166b44}%7>…>%n%>> %F{#222c25}%9<…<%~%<< %F{#734c8f}%(?.».%F{#ad1743}!) %f%b%k'
  '%F{#477b77}▃%F{#166b44}▆%F{#734c8f}▇ %F{#166b44}%8>…>%n%>>%F{#477b77} · %F{#222c25}%22<…<%~%<< %F{#734c8f}%(?.».%F{#ad1743}!) %f%b%k'
  '%F{#005c5d}▆▆%F{#1a3c47}▄ %F{#166b44}%8>…>%n%>> %F{#222c25}%20<…<%~%<< %F{#1a3c47}▄%F{#005c5d}▆▆ %F{#734c8f}%(?.».%F{#ad1743}!) %f%b%k'
)
typeset -ga _promptly_rights=( '' '%(?..  %F{#ad1743}exit %?%f)%(1j.  %F{#005266}%j job%(2j.s.)%f.)' )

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
PS2='%F{#477b77}... %f'
