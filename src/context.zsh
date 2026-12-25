# Native shell context. This code is included only when requested.
_promptly_detach() {
  emulate -L zsh
  precmd_functions=("${(@)precmd_functions:#_promptly_update}")
# @if duration
  preexec_functions=("${(@)preexec_functions:#_promptly_start}")
  unset _promptly_started
  unfunction _promptly_start
# @end
  unfunction _promptly_update _promptly_detach
}

# @if duration
# SECONDS remains available on shells built without zsh/datetime.
(( ${+EPOCHREALTIME} )) || zmodload -F zsh/datetime p:EPOCHREALTIME 2>/dev/null || true
_promptly_start() {
  typeset -g _promptly_started=${EPOCHREALTIME:-$SECONDS}
}
typeset -ga preexec_functions
preexec_functions+=(_promptly_start)
# @end
_promptly_update() {
  emulate -L zsh
  # An older export can share our RPROMPT expression but replaces the array.
  if [[ -z ${_promptly_active-} || ${RPROMPT-} != "${_promptly_rights[-1]-}" ]]; then
    _promptly_detach
    return 0
  fi
# @if duration
  _promptly_rights[@@DURATION@@]=''
  if [[ -n ${_promptly_started-} ]]; then
    local -F elapsed=$(( ${EPOCHREALTIME:-$SECONDS} - _promptly_started ))
    unset _promptly_started
    if (( elapsed >= 2 )); then
      local -i seconds=$(( elapsed + 0.5 ))
      local took=${seconds}s
      (( seconds >= 60 )) && took="$(( seconds / 60 ))m$(( seconds % 60 ))s"
      _promptly_rights[@@DURATION@@]="  %F{@@ACCENT@@}${took}%f"
    fi
  fi
# @end
# @if git
  # Read a local checkout's HEAD directly. Never run git, source repository
  # files or put user data in a parameter expression. Worktrees use a gitfile.
  local dir=$PWD meta head line branch=''
  _promptly_rights[@@GIT@@]=''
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
    _promptly_rights[@@GIT@@]="  %F{@@INK@@}git %16<@@ELLIPSIS@@<${branch//\%/%%}%<<%f"
  fi
# @end
# @if venv
  local envdir=${VIRTUAL_ENV:-${CONDA_DEFAULT_ENV-}}
  _promptly_rights[@@VENV@@]=''
  if [[ -n $envdir && $envdir != *[[:cntrl:]]* ]]; then
    local name=${envdir:t}
    _promptly_rights[@@VENV@@]="  %F{@@ACCENT@@}py %12>@@ELLIPSIS@@>${name//\%/%%}%>>%f"
  fi
# @end
  return 0
}
# Reserve the last entry to recognize our own array across prompt switches.
_promptly_rights+=("$RPROMPT")
typeset -ga precmd_functions
precmd_functions+=(_promptly_update)
_promptly_update
