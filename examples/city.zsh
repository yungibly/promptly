# Promptly / standalone generative zsh prompt
# Recipe: {"version":10,"seed":"april/10","style":"compose","palette":"generated","complexity":4,"glyphs":"unicode","label":"","background":"dark","user":true,"pathDepth":0,"widgets":["status","jobs"],"info":true,"material":"rounded","alphabet":"geometric","symmetry":"none","height":1,"density":0.317,"ornamentSeed":"april/10","engine":"skyline","spread":0.424,"fragments":9,"connectivity":0.408,"weight":0.45,"artSeed":"april/10","layoutSeed":"april/10","roleSeed":"april/10","motifSeed":"april/10","interactionSeed":"april/10","fragmentSeeds":{},"colorSeed":"april/10","colors":["#69777c","#829f9d","#91c4d6","#81b19a","#f1bcaf","#e1f0f6","#233237"],"colorProgram":{"generator":"chromatic-relationships/2","space":"oklch","baseHue":221.951386,"hueSpread":-58.65899,"counter":-186.905367,"chroma":0.058206,"referenceBackground":"#242733","surfaceIndex":6,"roles":[{"role":"quiet","lightness":0.56,"chroma":0.018626,"hue":221.951386,"hex":"#69777c"},{"role":"line","lightness":0.68,"chroma":0.032013,"hue":192.621891,"hex":"#829f9d"},{"role":"accent1","lightness":0.79,"chroma":0.058206,"hue":221.951386,"hex":"#91c4d6"},{"role":"accent2","lightness":0.72,"chroma":0.061699,"hue":163.292396,"hex":"#81b19a"},{"role":"accent3","lightness":0.84,"chroma":0.064027,"hue":35.046019,"hex":"#f1bcaf"},{"role":"text","lightness":0.945,"chroma":0.018,"hue":221.951386,"hex":"#e1f0f6"},{"role":"surface","lightness":0.305,"chroma":0.020985,"hue":221.951386,"hex":"#233237"}]}}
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
  '%F{#f1bcaf}%(?.>.%F{#ff8399}!)%f%b%k'
  '%F{#f1bcaf}%(?.>.%F{#ff8399}!) %f%b%k'
  '%F{#91c4d6}%6>…>%n%>> %F{#e1f0f6}%7<…<%~%<< %F{#f1bcaf}%(?.❯.%F{#ff8399}!) %f%b%k'
  '%F{#91c4d6}%6>…>%n%>> %F{#e1f0f6}%13<…<%~%<< %F{#f1bcaf}%(?.❯.%F{#ff8399}!) %f%b%k'
  '%F{#829f9d}▃%F{#91c4d6}▆%F{#f1bcaf}▅ %F{#91c4d6}%7>…>%n%>> %F{#e1f0f6}%9<…<%~%<< %F{#f1bcaf}%(?.❯.%F{#ff8399}!) %f%b%k'
  '%F{#829f9d}▃%F{#91c4d6}▆%F{#f1bcaf}▅ %F{#91c4d6}%7>…>%n%>> %F{#e1f0f6}%16<…<%~%<< %F{#f1bcaf}%(?.❯.%F{#ff8399}!) %f%b%k'
  '%F{#829f9d}▃%F{#91c4d6}▆%F{#f1bcaf}▅ %F{#91c4d6}%8>…>%n%>>%F{#829f9d} · %F{#e1f0f6}%22<…<%~%<< %F{#f1bcaf}%(?.❯.%F{#ff8399}!) %f%b%k'
  '%F{#91c4d6}%8>…>%n%>> ▂%F{#f1bcaf}▟%F{#80b6a7}▃ %F{#e1f0f6}%20<…<%~%<< %F{#8cb8a2}▃%F{#a1c6b4}▆%F{#b7d4c5}▃ %F{#f1bcaf}%(?.❯.%F{#ff8399}!) %f%b%k'
)
typeset -ga _promptly_rights=( '' '%(?..  %F{#ff8399}exit %?%f)%(1j.  %F{#81b19a}%j job%(2j.s.)%f.)' )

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
PS2='%F{#829f9d}... %f'
