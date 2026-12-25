# Promptly / standalone generative zsh prompt
# Recipe: {"version":11,"seed":"silks/22","style":"compose","palette":"generated","complexity":3,"glyphs":"unicode","label":"","background":"dark","user":true,"pathDepth":0,"widgets":["status","jobs"],"info":true,"material":"heavy","alphabet":"geometric","symmetry":"mirror","height":1,"density":0.341,"ornamentSeed":"silks/22","engine":"prism","spread":0.979,"fragments":9,"connectivity":0,"weight":0.904,"artSeed":"silks/22","layoutSeed":"silks/22","roleSeed":"silks/22","motifSeed":"silks/22","interactionSeed":"silks/22","fragmentSeeds":{},"colorSeed":"silks/22","colors":["#577d7b","#5ea6ab","#1dd5d0","#00b9d0","#32e9cc","#e0f1f0","#1c3433"],"colorProgram":{"generator":"chromatic-relationships/2","space":"oklch","baseHue":192.101007,"hueSpread":18.125885,"counter":-13.387412,"chroma":0.13198,"referenceBackground":"#242733","surfaceIndex":6,"roles":[{"role":"quiet","lightness":0.56,"chroma":0.042233,"hue":192.101007,"hex":"#577d7b"},{"role":"line","lightness":0.68,"chroma":0.072589,"hue":201.16395,"hex":"#5ea6ab"},{"role":"accent1","lightness":0.79,"chroma":0.13198,"hue":192.101007,"hex":"#1dd5d0"},{"role":"accent2","lightness":0.72,"chroma":0.124619,"hue":210.226892,"hex":"#00b9d0"},{"role":"accent3","lightness":0.84,"chroma":0.145178,"hue":178.713595,"hex":"#32e9cc"},{"role":"text","lightness":0.945,"chroma":0.018,"hue":192.101007,"hex":"#e0f1f0"},{"role":"surface","lightness":0.305,"chroma":0.029838,"hue":192.101007,"hex":"#1c3433"}]}}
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
  '%F{#32e9cc}%(?.>.%F{#ff8399}!)%f%b%k'
  '%F{#32e9cc}%(?.>.%F{#ff8399}!) %f%b%k'
  '%F{#1dd5d0}%6>…>%n%>> %F{#e0f1f0}%7<…<%~%<< %F{#32e9cc}%(?.❯.%F{#ff8399}!) %f%b%k'
  '%F{#5ea6ab}▞%F{#1dd5d0}▚ %6>…>%n%>> %B%F{#e0f1f0}%10<…<%~%<<%b %F{#32e9cc}%(?.❯.%F{#ff8399}!) %f%b%k'
  '%F{#5ea6ab}▞%F{#1dd5d0}▚%F{#32e9cc}▞ %F{#1dd5d0}%6>…>%n%>> %B%F{#e0f1f0}%12<…<%~%<<%b %F{#32e9cc}%(?.❯.%F{#ff8399}!) %f%b%k'
  '%F{#51e4d2}◖%K{#1abdb5}◤%k◗%K{#00b9d0}%F{#000000} %F{#1c3433}%6>…>%n%>>%F{#000000} %k %B%F{#e0f1f0}%8<…<%~%<<%b %F{#51e4d2}◖%K{#1abdb5}◥%k◗ %F{#32e9cc}%(?.❯.%F{#ff8399}!) %f%b%k'
  '%F{#51e4d2}◖%K{#1abdb5}◤%k◗%K{#00b9d0}%F{#000000} %F{#1c3433}%6>…>%n%>>%F{#000000} %k %B%F{#e0f1f0}%12<…<%~%<<%b %F{#51e4d2}◖%K{#1abdb5}◥%k◗ %F{#32e9cc}%(?.❯.%F{#ff8399}!) %f%b%k'
  '%F{#51e4d2}◖%K{#1abdb5}◤%k◗%K{#00b9d0}%F{#000000} %F{#1c3433}%6>…>%n%>>%F{#000000} %k %B%F{#e0f1f0}%16<…<%~%<<%b %F{#51e4d2}◖%K{#1abdb5}◥%k◗ %F{#32e9cc}%(?.❯.%F{#ff8399}!) %f%b%k'
  '%F{#51e4d2}◖%K{#1abdb5}◤%k◗%K{#00b9d0}%F{#000000} %F{#1c3433}%8>…>%n%>>%F{#000000} %k %B%F{#e0f1f0}%19<…<%~%<<%b %F{#51e4d2}◖%K{#1abdb5}◥%k◗ %F{#32e9cc}%(?.❯.%F{#ff8399}!) %f%b%k'
)
typeset -ga _promptly_rights=( '' '%(?..  %F{#ff8399}exit %?%f)%(1j.  %F{#00b9d0}%j job%(2j.s.)%f.)' )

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
PS2='%F{#5ea6ab}... %f'
