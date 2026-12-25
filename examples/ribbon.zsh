# Promptly / standalone generative zsh prompt
# Recipe: {"version":10,"seed":"atelier/24","style":"compose","palette":"generated","complexity":8,"glyphs":"unicode","label":"","background":"dark","user":true,"pathDepth":0,"widgets":["status","jobs"],"info":true,"material":"square","alphabet":"geometric","symmetry":"none","height":1,"density":0.629,"ornamentSeed":"atelier/24","engine":"ribbon","spread":0.973,"fragments":2,"connectivity":0.113,"weight":0.943,"artSeed":"atelier/24","layoutSeed":"atelier/24","roleSeed":"atelier/24","motifSeed":"atelier/24","interactionSeed":"atelier/24","fragmentSeeds":{},"colorSeed":"atelier/24","colors":["#5c7d72","#61a5ab","#4dd5b4","#28b3e8","#9de084","#e1f1ec","#1f342e"],"colorProgram":{"generator":"chromatic-relationships/2","space":"oklch","baseHue":173.75177,"hueSpread":56.46951,"counter":-36.318992,"chroma":0.126951,"referenceBackground":"#242733","surfaceIndex":6,"roles":[{"role":"quiet","lightness":0.56,"chroma":0.040624,"hue":173.75177,"hex":"#5c7d72"},{"role":"line","lightness":0.68,"chroma":0.069823,"hue":201.986525,"hex":"#61a5ab"},{"role":"accent1","lightness":0.79,"chroma":0.126951,"hue":173.75177,"hex":"#4dd5b4"},{"role":"accent2","lightness":0.72,"chroma":0.134568,"hue":230.22128,"hex":"#28b3e8"},{"role":"accent3","lightness":0.84,"chroma":0.139646,"hue":137.432778,"hex":"#9de084"},{"role":"text","lightness":0.945,"chroma":0.018,"hue":173.75177,"hex":"#e1f1ec"},{"role":"surface","lightness":0.305,"chroma":0.029234,"hue":173.75177,"hex":"#1f342e"}]}}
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
  '%F{#9de084}%(?.>.%F{#ff8399}!)%f%b%k'
  '%F{#9de084}%(?.>.%F{#ff8399}!) %f%b%k'
  '%F{#4dd5b4}%6>…>%n%>> %F{#e1f1ec}%7<…<%~%<< %F{#9de084}%(?.❯.%F{#ff8399}!) %f%b%k'
  '%F{#4dd5b4}%6>…>%n%>> %F{#e1f1ec}%13<…<%~%<< %F{#9de084}%(?.❯.%F{#ff8399}!) %f%b%k'
  '%F{#61a5ab}▌%F{#4dd5b4}▐ %7>…>%n%>> %F{#e1f1ec}%10<…<%~%<< %F{#9de084}%(?.❯.%F{#ff8399}!) %f%b%k'
  '%F{#61a5ab}▌%F{#4dd5b4}▐ %7>…>%n%>> %F{#e1f1ec}%17<…<%~%<< %F{#9de084}%(?.❯.%F{#ff8399}!) %f%b%k'
  '%F{#61a5ab}▌%F{#4dd5b4}▐ %8>…>%n%>>%F{#61a5ab} · %F{#e1f1ec}%23<…<%~%<< %F{#9de084}%(?.❯.%F{#ff8399}!) %f%b%k'
  '%F{#28b3e8}◥%K{#28b3e8} %F{#1f342e}%8>…>%n%>>%F{#28b3e8} %k %K{#274a40}%F{#274a40} %F{#e1f1ec}%19<…<%~%<<%F{#274a40} %K{#7ebc83}%F{#416f58}╲%K{#7ddda2}%F{#417c64}╲%K{#25cfc4}%F{#2e766a}╲%k%F{#28b3e8}◣ %F{#9de084}%(?.❯.%F{#ff8399}!) %f%b%k'
)
typeset -ga _promptly_rights=( '' '%(?..  %F{#ff8399}exit %?%f)%(1j.  %F{#28b3e8}%j job%(2j.s.)%f.)' )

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
PS2='%F{#61a5ab}... %f'
