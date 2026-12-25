# Promptly / standalone generative zsh prompt
# Recipe: {"version":10,"seed":"atelier/33","style":"compose","palette":"generated","complexity":3,"glyphs":"unicode","label":"","background":"dark","user":false,"pathDepth":1,"widgets":["status","git","duration","venv","jobs"],"info":true,"material":"square","alphabet":"geometric","symmetry":"mirror","height":1,"density":0.45,"ornamentSeed":"atelier/33","engine":"ribbon","spread":0.348,"fragments":3,"connectivity":0.501,"weight":0.291,"artSeed":"atelier/33","layoutSeed":"atelier/33","roleSeed":"atelier/33","motifSeed":"atelier/33","interactionSeed":"atelier/33","fragmentSeeds":{},"colorSeed":"atelier/33","colors":["#64787e","#7aa19f","#7ec7dc","#6eb69a","#f3bf8f","#e0f0f5","#223237"],"colorProgram":{"generator":"chromatic-relationships/2","space":"oklch","baseHue":217.713517,"hueSpread":-50.782998,"counter":-153.070976,"chroma":0.078738,"referenceBackground":"#242733","surfaceIndex":6,"roles":[{"role":"quiet","lightness":0.56,"chroma":0.025196,"hue":217.713517,"hex":"#64787e"},{"role":"line","lightness":0.68,"chroma":0.043306,"hue":192.322018,"hex":"#7aa19f"},{"role":"accent1","lightness":0.79,"chroma":0.078738,"hue":217.713517,"hex":"#7ec7dc"},{"role":"accent2","lightness":0.72,"chroma":0.083462,"hue":166.930519,"hex":"#6eb69a"},{"role":"accent3","lightness":0.84,"chroma":0.086612,"hue":64.642541,"hex":"#f3bf8f"},{"role":"text","lightness":0.945,"chroma":0.018,"hue":217.713517,"hex":"#e0f0f5"},{"role":"surface","lightness":0.305,"chroma":0.023449,"hue":217.713517,"hex":"#223237"}]}}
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
  '%F{#f3bf8f}%(?.>.%F{#ff8399}!)%f%b%k'
  '%F{#f3bf8f}%(?.>.%F{#ff8399}!) %f%b%k'
  '%F{#e0f0f5}%14<…<%1~%<< %F{#f3bf8f}%(?.❯.%F{#ff8399}!) %f%b%k'
  '%F{#e0f0f5}%20<…<%1~%<< %F{#f3bf8f}%(?.❯.%F{#ff8399}!) %f%b%k'
  '%F{#7aa19f}▌%F{#7ec7dc}▐ %F{#e0f0f5}%18<…<%1~%<< %F{#f3bf8f}%(?.❯.%F{#ff8399}!) %f%b%k'
  '%F{#7aa19f}▌%F{#7ec7dc}▐ %F{#e0f0f5}%24<…<%1~%<< %F{#f3bf8f}%(?.❯.%F{#ff8399}!) %f%b%k'
  '%F{#7ec7dc}◥%K{#7ec7dc} %F{#223237}%24<…<%1~%<<%F{#7ec7dc} %k◤ %F{#f3bf8f}%(?.❯.%F{#ff8399}!) %f%b%k'
)
typeset -ga _promptly_rights=( '' '%(?..  %F{#ff8399}exit %?%f)' '' '' '' '%(1j.  %F{#6eb69a}%j job%(2j.s.)%f.)' )

promptly_off() {
  (( ${+functions[_promptly_detach]} )) && _promptly_detach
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
PROMPT='${_promptly_frames[$((_promptly_w=(${COLUMNS:-80}<2?1:${COLUMNS:-80}>1001?1000:${COLUMNS:-80}-1),(_promptly_w<=38?(_promptly_w<=26?(_promptly_w<=1?1:2):(_promptly_w<=32?3:4)):(_promptly_w<=47?(_promptly_w<=45?5:6):7))))]}'
RPROMPT='${_promptly_rights[$(( ${COLUMNS:-80} >= 48 ? 2 : 1 ))]}${_promptly_rights[$(( ${COLUMNS:-80} >= 60 ? 3 : 1 ))]}${_promptly_rights[$(( ${COLUMNS:-80} >= 48 ? 4 : 1 ))]}${_promptly_rights[$(( ${COLUMNS:-80} >= 68 ? 5 : 1 ))]}${_promptly_rights[$(( ${COLUMNS:-80} >= 48 ? 6 : 1 ))]}'
PS2='%F{#7aa19f}... %f'
# Native shell context. This code is included only when requested.
_promptly_detach() {
  emulate -L zsh
  precmd_functions=("${(@)precmd_functions:#_promptly_update}")
  preexec_functions=("${(@)preexec_functions:#_promptly_start}")
  unset _promptly_started
  unfunction _promptly_start
  unfunction _promptly_update _promptly_detach
}

# SECONDS remains available on shells built without zsh/datetime.
(( ${+EPOCHREALTIME} )) || zmodload -F zsh/datetime p:EPOCHREALTIME 2>/dev/null || true
_promptly_start() {
  typeset -g _promptly_started=${EPOCHREALTIME:-$SECONDS}
}
typeset -ga preexec_functions
preexec_functions+=(_promptly_start)
_promptly_update() {
  emulate -L zsh
  # An older export can share our RPROMPT expression but replaces the array.
  if [[ -z ${_promptly_active-} || ${RPROMPT-} != "${_promptly_rights[-1]-}" ]]; then
    _promptly_detach
    return 0
  fi
  _promptly_rights[4]=''
  if [[ -n ${_promptly_started-} ]]; then
    local -F elapsed=$(( ${EPOCHREALTIME:-$SECONDS} - _promptly_started ))
    unset _promptly_started
    if (( elapsed >= 2 )); then
      local -i seconds=$(( elapsed + 0.5 ))
      local took=${seconds}s
      (( seconds >= 60 )) && took="$(( seconds / 60 ))m$(( seconds % 60 ))s"
      _promptly_rights[4]="  %F{#6eb69a}${took}%f"
    fi
  fi
  # Read a local checkout's HEAD directly. Never run git, source repository
  # files or put user data in a parameter expression. Worktrees use a gitfile.
  local dir=$PWD meta head line branch=''
  _promptly_rights[3]=''
  while true; do
    meta=$dir/.git
    if [[ -d $meta ]]; then
      break
    elif [[ -f $meta ]]; then
      IFS= builtin read -r line 2>/dev/null < "$meta" || break
      [[ $line == 'gitdir: '?* ]] || break
      meta=${line#gitdir: }
      [[ $meta == /* ]] || meta=$dir/$meta
      break
    fi
    [[ $dir == / || $dir == "${dir:h}" ]] && break
    dir=${dir:h}
  done
  if [[ -f $meta/HEAD && -r $meta/HEAD && ! -L $meta/HEAD ]] &&
      IFS= builtin read -r head 2>/dev/null < "$meta/HEAD"; then
    if [[ $head == 'ref: refs/heads/'?* && $head != *[[:cntrl:]]* ]]; then
      branch=${head#ref: refs/heads/}
    elif [[ ( ${#head} == 40 || ${#head} == 64 ) && $head != *[^[:xdigit:]]* ]]; then
      branch=@${head[1,7]}
    fi
  fi
  if [[ -n $branch ]]; then
    if (( ${#branch} > 16 )) && [[ $branch == */* ]]; then branch=${branch:t}; fi
    _promptly_rights[3]="  %F{#7ec7dc}git %16<…<${branch//\%/%%}%<<%f"
  fi
  local envdir=${VIRTUAL_ENV:-${CONDA_DEFAULT_ENV-}}
  _promptly_rights[5]=''
  if [[ -n $envdir && $envdir != *[[:cntrl:]]* ]]; then
    local name=${envdir:t}
    _promptly_rights[5]="  %F{#6eb69a}py %12>…>${name//\%/%%}%>>%f"
  fi
  return 0
}
# Reserve the last entry to recognize our own array across prompt switches.
_promptly_rights+=("$RPROMPT")
typeset -ga precmd_functions
precmd_functions+=(_promptly_update)
_promptly_update
