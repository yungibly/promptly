# Promptly / standalone generative Bash prompt
# Recipe: @@RECIPE@@
# Precompiled single-line art. Restore your prompt with promptly_off.
[[ -n ${BASH_VERSION-} ]] || { printf '%s\n' 'Promptly requires Bash 5.1 or later.' >&2; return 1; }
if (( BASH_VERSINFO[0] < 5 || BASH_VERSINFO[0] == 5 && BASH_VERSINFO[1] < 1 )); then
  printf '%s\n' 'Promptly requires Bash 5.1 or later for PROMPT_COMMAND arrays.' >&2
  return 1
fi
if ! shopt -q promptvars; then
  printf '%s\n' 'Promptly needs the default Bash promptvars setting. Your prompt is unchanged.' >&2
  return 1
fi

# Attribute letters are case sensitive even if the user set nocasematch.
_promptly_attrs=${PROMPT_COMMAND[*]@a}
if [[ ${_promptly_attrs#*[Ailru]} != "$_promptly_attrs" ]]; then
  unset _promptly_attrs
  printf '%s\n' 'Promptly requires a writable PROMPT_COMMAND string or indexed array.' >&2
  return 1
fi
unset _promptly_attrs
if [[ ${_promptly_active-} == bash ]] && declare -F promptly_off >/dev/null; then promptly_off; fi
_promptly_active=bash
_promptly_saved=("${PS1-}" "${PS2-}" "${PS1+x}" "${PS2+x}")
_promptly_literal=('\' '$' '`' '!')
_promptly_cols=''
# @if widgets
_promptly_styles=(
  @@STYLES@@
)
_promptly_values=()
# @end
# @if duration
_promptly_saved+=("${PS0-}" "${PS0+x}")
_promptly_empty='' _promptly_started=''
# PS0 expands after Readline accepts a command. The empty slice records
# microseconds without printing anything or installing a DEBUG trap.
PS0='${_promptly_empty:$((_promptly_started=${EPOCHREALTIME//[!0-9]/})):0}'${PS0-}
# @end

# @if path|project|runtime|git|host|ssh|container|venv|pipeline
# Clip live text only on change for the identity fields. ASCII needs no
# scan. Bound the Unicode walk, counting combining marks and wide glyphs.
_promptly_clip() {
  local n=${#1} limit=$2 dots='@@ELLIPSIS@@'
  local keep=$((limit - ${#dots}))
  if [[ $1 != *[!$' '-~]* ]]; then
    if (( n <= limit )); then text=$1 cells=$n
    elif [[ $3 == tail ]]; then text=$dots${1:n-keep} cells=$limit
    else text=${1:0:keep}$dots cells=$limit
    fi
    return 0
  fi
  local i=0 step=1 ch size partial='' used=0
  if [[ $3 == tail ]]; then i=$((n-1)) step=-1; fi
  text='' cells=0
  while (( i >= 0 && i < n )); do
    ch=${1:i:1}
    case $ch in
      [![:print:]]|[$'\u200b'-$'\u200f'$'\u2028'-$'\u202e'$'\u2060'-$'\u206f']) size=1 ch='?' ;;
      [$'\u0300'-$'\u036f'$'\u1ab0'-$'\u1aff'$'\u1dc0'-$'\u1dff'$'\u20d0'-$'\u20ff'$'\ufe00'-$'\ufe0f'$'\ufe20'-$'\ufe2f']) size=0 ;;
      [$'\u1100'-$'\u115f'$'\u2329\u232a'$'\u2e80'-$'\ua4cf'$'\ua960'-$'\ua97f'$'\uac00'-$'\ud7a3'$'\uf900'-$'\ufaff'$'\ufe10'-$'\ufe19'$'\ufe30'-$'\ufe6f'$'\uff01'-$'\uff60'$'\uffe0'-$'\uffe6'$'\U0001f000'-$'\U0001faff'$'\U00020000'-$'\U0003fffd']) size=2 ;;
      *) size=1 ;;
    esac
    if (( cells + size > limit || ${#text} >= 128 )); then
      if (( step < 0 )); then text=$dots$partial; else text=$partial$dots; fi
      cells=$((used + ${#dots}))
      return 0
    fi
    if (( step < 0 )); then text=$ch$text; else text+=$ch; fi
    cells=$((cells + size))
    if (( cells <= keep )); then partial=$text used=$cells; fi
    i=$((i + step))
  done
}
# @end

_promptly_layout() {
  local cols=$1 name_width=0 path_width=0 folder=0 text cells
  if [[ $cols == *[!0-9]* || ${#cols} -gt 6 ]]; then cols=80; fi
  cols=$((10#$cols))
  _promptly_cols=$cols
# @if path
  _promptly_pwd=${PWD:-/} _promptly_home=${HOME-}
  local path=$_promptly_pwd leaf leaf_cells
  if [[ -n $_promptly_home ]]; then
    # File names remain case sensitive even with shopt -s nocasematch.
    local relative=${path#"$_promptly_home"/}
    if [ "$path" = "$_promptly_home" ]; then path='~'
    elif [ "$path" != "$relative" ]; then path="~/$relative"
    fi
  fi
  leaf=${path##*/}
  leaf=${leaf:-/} leaf_cells=${#leaf}
  if [[ $leaf == *[!$' '-~]* ]]; then _promptly_clip "$leaf" 64 tail; leaf_cells=$cells; fi
# @end
@@LAYOUTS@@
# @if user
  _promptly_user=${USER:-${LOGNAME:-?}}
  if (( name_width )); then
    _promptly_clip "$_promptly_user" "$name_width" head
    _promptly_name=$text _promptly_base=$((_promptly_base + cells))
  fi
# @end
# @if path
  if (( path_width )); then
    if (( folder )); then path=$leaf; fi
# @end
# @if depth
    local parent=$path depth=@@DEPTH@@
    while (( depth-- )); do
      if [[ $parent != */* ]]; then parent=''; break; fi
      parent=${parent%/*}
    done
    if [[ -n $parent ]]; then path=${path#"$parent"/}; fi
# @end
# @if path
    # Drop whole parents before clipping the folder name itself.
    _promptly_clip "$path" "$path_width" tail
    if [[ $text != "$path" && $path != "$leaf" ]]; then _promptly_clip "$leaf" "$path_width" tail; fi
    _promptly_path=$text _promptly_base=$((_promptly_base + cells))
  fi
# @end
}

# @if widgets
# Admit widgets by priority, then concatenate their slots in recipe order.
# Values stay in the array. Only compiler-authored references enter PS1.
_promptly_offer() {
  local text=$2 cells=${#2} prefix=${5-}
  # Most branch, runtime and environment names already fit.
  if (( $# >= 4 )) && { (( cells > $3 )) || [[ $2 == *[!$' '-~]* ]]; }; then
    _promptly_clip "$2" "$3" "$4"
  fi
  cells=$((cells + ${#prefix} + 2))
  if (( _promptly_cursor + cells <= _promptly_cols - 17 )); then
    _promptly_values[$1]=$prefix$text
    slots[$1]=${_promptly_styles[$1]}
    _promptly_cursor=$((_promptly_cursor + cells))
  fi
}
# @end
# @if git|operation|runtime|stash
# Read through EOF, including any embedded newlines. A NUL or a full
# buffer means read succeeded, so reject that file.
_promptly_read() {
  REPLY=''
  [[ -f $1 && ! -L $1 ]] || return 1
  if LC_ALL=C IFS= builtin read -r -n 4096 -d '' REPLY 2>/dev/null < "$1"; then return 1; fi
  REPLY=${REPLY%$'\n'}
  REPLY=${REPLY%$'\r'}
  [[ -n $REPLY && $REPLY != *[[:cntrl:]]* ]]
}
# @end
# @if git|operation|project|runtime|stash
_promptly_here='' _promptly_root='' _promptly_refresh=0

# A single bounded directory walk, shared across the selected probes.
_promptly_discover() {
  local dir=${PWD:-/} depth=64
  _promptly_here=$dir _promptly_root='' _promptly_refresh=$((SECONDS + 5))
# @end
# @if project|runtime
  local project='' tool='' pin=''
# @end
# @if git|operation|project|runtime|stash
  while (( depth-- >= 0 )); do
# @end
# @if project|runtime
    if [[ -z $pin ]]; then
      if [[ ( -z $tool || $tool == node ) && -f $dir/.nvmrc ]]; then tool=node pin=$dir/.nvmrc
      elif [[ ( -z $tool || $tool == node ) && -f $dir/.node-version ]]; then tool=node pin=$dir/.node-version
      elif [[ ( -z $tool || $tool == py ) && -f $dir/.python-version ]]; then tool=py pin=$dir/.python-version
      elif [[ ( -z $tool || $tool == ruby ) && -f $dir/.ruby-version ]]; then tool=ruby pin=$dir/.ruby-version
      elif [[ ( -z $tool || $tool == go ) && -f $dir/.go-version ]]; then tool=go pin=$dir/.go-version
      elif [[ ( -z $tool || $tool == java ) && -f $dir/.java-version ]]; then tool=java pin=$dir/.java-version
      elif [[ ( -z $tool || $tool == rust ) && -f $dir/rust-toolchain ]]; then tool=rust pin=$dir/rust-toolchain
      fi
    fi
    if [[ -z $tool ]]; then
      if [[ -f $dir/Cargo.toml || -f $dir/rust-toolchain.toml ]]; then tool=rust
      elif [[ -f $dir/go.mod ]]; then tool=go
      elif [[ -f $dir/pyproject.toml || -f $dir/requirements.txt || -f $dir/setup.py ]]; then tool=py
      elif [[ -f $dir/bun.lock || -f $dir/bun.lockb ]]; then tool=bun
      elif [[ -f $dir/deno.json || -f $dir/deno.jsonc ]]; then tool=deno
      elif [[ -f $dir/package.json ]]; then tool=node
      elif [[ -f $dir/Gemfile ]]; then tool=ruby
      elif [[ -f $dir/pom.xml || -f $dir/build.gradle || -f $dir/build.gradle.kts ]]; then tool=java
      elif [[ -f $dir/composer.json ]]; then tool=php
      elif [[ -f $dir/Package.swift ]]; then tool=swift
      elif [[ -f $dir/build.zig ]]; then tool=zig
      fi
    fi
# @end
# @if project
    if [[ -z $project && ( -n $tool || -f $dir/Makefile || -f $dir/CMakeLists.txt ) ]]; then project=$dir; fi
# @end
# @if git|operation|project|runtime|stash
    if [[ -e $dir/.git ]]; then _promptly_root=$dir; break; fi
    [[ $dir == / ]] && break
    dir=${dir%/*}
    dir=${dir:-/}
  done
# @end
# @if project
  project=${project:-$_promptly_root}
  _promptly_project=${project##*/}
# @end
# @if runtime
  if [[ -n $pin ]] && _promptly_read "$pin" &&
     [[ ${#REPLY} -le 64 && $REPLY == [[:alnum:]]* && $REPLY != *[![:alnum:].+/_*-]* ]]; then
    tool+=" $REPLY"
  fi
  _promptly_runtime=$tool
# @end
# @if git|operation|project|runtime|stash
}
# @end

# @if stash
_promptly_stash() {
  local dir=$1 log entries=()
  if [[ -e $dir/commondir ]]; then
    _promptly_read "$dir/commondir" || return 0
    if [[ $REPLY == /* ]]; then dir=$REPLY; else dir=$dir/$REPLY; fi
  fi
  log=$dir/logs/refs/stash
  if [[ -f $log && ! -L $log && -s $log ]]; then
    if LC_ALL=C IFS=$'\n' builtin read -r -n 4096 -d '' -a entries 2>/dev/null < "$log"; then
      _promptly_offer @@STASH@@ stash
      return 0
    elif (( ${#entries[@]} )); then
      _promptly_offer @@STASH@@ "stash ${#entries[@]}"
      return 0
    fi
  fi
  if [[ -f $dir/refs/stash && ! -L $dir/refs/stash && -s $dir/refs/stash ]]; then
    _promptly_offer @@STASH@@ stash
  fi
}
# @end
# @if widgets
_promptly_widgets() {
  local slots=() IFS=''
# @end
# @if status
  if [[ $code != 0 ]]; then _promptly_offer @@STATUS@@ "exit $code"; fi
# @end
# @if pipeline
  IFS='|'
  local stages="${results[*]}"
  IFS=''
  if [[ $stages == *'|'* && $stages == *[1-9]* && $stages != *[!0-9'|']* ]]; then
    _promptly_offer @@PIPELINE@@ "$stages" 16 head 'pipe '
  fi
# @end
# @if duration
  if [[ -n $_promptly_started ]]; then
    local elapsed=$((${EPOCHREALTIME//[!0-9]/} - _promptly_started))
    if (( elapsed >= 2000000 )); then
      local seconds=$(((elapsed + 500000) / 1000000))
      local took=${seconds}s
      if (( seconds >= 60 )); then took="$((seconds / 60))m$((seconds % 60))s"; fi
      _promptly_offer @@DURATION@@ "$took"
    fi
  fi
# @end
# @if jobs
  local jobs='\j'
  jobs=${jobs@P}
  if [[ $jobs == 1 ]]; then _promptly_offer @@JOBS@@ '1 job'
  elif [[ $jobs != 0 ]]; then _promptly_offer @@JOBS@@ "$jobs jobs"
  fi
# @end
# @if write
  if [[ ! -w . ]]; then _promptly_offer @@WRITE@@ read-only; fi
# @end
# @if root
  if (( EUID == 0 )); then _promptly_offer @@ROOT@@ root; fi
# @end
# @if git|operation|runtime|stash
  local REPLY
# @end
# @if git|operation|project|runtime|stash
  if [ "${PWD:-/}" != "$_promptly_here" ] || [[ ( $_promptly_root != "$_promptly_here" && -e .git ) ||
        ( -n $_promptly_root && ! -e $_promptly_root/.git ) ]] || (( SECONDS >= _promptly_refresh )); then
    _promptly_discover
  fi
# @end
# @if git|operation|stash
  local meta=''
  if [[ -n $_promptly_root ]]; then
    meta=$_promptly_root/.git
    if [[ ! -d $meta ]]; then
      if _promptly_read "$meta" && [[ $REPLY == 'gitdir: '?* ]]; then
        meta=${REPLY#gitdir: }
        if [[ $meta != /* ]]; then meta=$_promptly_root/$meta; fi
      else
        meta=''
      fi
    fi
  fi
# @end
# @if operation
  if [[ -n $meta ]]; then
    local op='' step='' total='' current
    if [[ -d $meta/rebase-merge ]]; then
      op=rebase step=$meta/rebase-merge/msgnum total=$meta/rebase-merge/end
    elif [[ -d $meta/rebase-apply ]]; then
      op=rebase step=$meta/rebase-apply/next total=$meta/rebase-apply/last
      if [[ -f $meta/rebase-apply/applying ]]; then op=am; fi
    elif [[ -f $meta/REBASE_HEAD ]]; then op=rebase
    elif [[ -f $meta/MERGE_HEAD ]]; then op=merge
    elif [[ -f $meta/CHERRY_PICK_HEAD ]]; then op=pick
    elif [[ -f $meta/REVERT_HEAD ]]; then op=revert
    elif [[ -f $meta/BISECT_LOG || -f $meta/BISECT_START ]]; then op=bisect
    fi
    if [[ -n $step ]] && _promptly_read "$step" && [[ ${#REPLY} -le 5 && $REPLY != *[!0-9]* && $REPLY == *[1-9]* ]]; then
      current=$REPLY
      if _promptly_read "$total" && [[ ${#REPLY} -le 5 && $REPLY != *[!0-9]* && $REPLY == *[1-9]* ]]; then op+=" $current/$REPLY"; fi
    fi
    if [[ -n $op ]]; then _promptly_offer @@OPERATION@@ "$op"; fi
  fi
# @end
# @if clock
  local time
  builtin printf -v time '%(%H:%M)T' -1
  _promptly_offer @@CLOCK@@ "$time"
# @end
# @if clock12
  local time
  LC_ALL=C builtin printf -v time '%(%I:%M %p)T' -1
  _promptly_offer @@CLOCK12@@ "$time"
# @end
# @if seconds
  local time
  builtin printf -v time '%(%H:%M:%S)T' -1
  _promptly_offer @@SECONDS@@ "$time"
# @end
# @if git
  if [[ -n $meta ]] && _promptly_read "$meta/HEAD"; then
    local branch=''
    if [[ $REPLY == 'ref: refs/heads/'?* ]]; then
      branch=${REPLY#ref: refs/heads/}
      if (( ${#branch} > 16 )) && [[ $branch == */* ]]; then branch=${branch##*/}; fi
    elif [[ ( ${#REPLY} == 40 || ${#REPLY} == 64 ) && $REPLY != *[![:xdigit:]]* ]]; then
      branch=@${REPLY:0:7}
    fi
    if [[ -n $branch ]]; then _promptly_offer @@GIT@@ "$branch" 16 tail 'git '; fi
  fi
# @end
# @if stash
  if [[ -n $meta ]]; then _promptly_stash "$meta"; fi
# @end
# @if host|ssh
  local host=${HOSTNAME-}
  host=${host%%.*}
# @end
# @if ssh
  if [[ -n ${SSH_CONNECTION-}${SSH_CLIENT-}${SSH_TTY-} ]]; then _promptly_offer @@SSH@@ "$host" 16 head 'ssh '; fi
# @end
# @if runtime
  if [[ -n $_promptly_runtime ]]; then _promptly_offer @@RUNTIME@@ "$_promptly_runtime" 16 head; fi
# @end
# @if venv
  local envdir=${VIRTUAL_ENV:-${CONDA_DEFAULT_ENV-}}
  if [[ -n $envdir && $envdir != *[[:cntrl:]]* ]]; then
    envdir=${envdir%/}
    _promptly_offer @@VENV@@ "${envdir##*/}" 12 head 'py '
  fi
# @end
# @if project
  if [[ -n $_promptly_project && $_promptly_project != *[[:cntrl:]]* ]]; then _promptly_offer @@PROJECT@@ "$_promptly_project" 14 head 'project '; fi
# @end
# @if container
  local box=${container-}
  if [[ ${DEVCONTAINER-} == true || ${DEVCONTAINER-} == 1 || ${REMOTE_CONTAINERS-} == true || ${REMOTE_CONTAINERS-} == 1 ]]; then box=devcontainer
  elif [[ ${CODESPACES-} == true ]]; then box=codespace
  fi
  if [[ $box == [[:alpha:]]* && $box != *[![:alnum:]_.-]* ]]; then _promptly_offer @@CONTAINER@@ "$box" 14 head; fi
# @end
# @if env
  if [[ -n ${DIRENV_DIR-} ]]; then _promptly_offer @@ENV@@ direnv
  elif [[ -n ${IN_NIX_SHELL-} ]]; then _promptly_offer @@ENV@@ nix
  fi
# @end
# @if host
  if [[ -n $host ]]; then _promptly_offer @@HOST@@ "$host" 16 head '@'; fi
# @end
# @if date
  local today
  builtin printf -v today '%(%m-%d)T' -1
  _promptly_offer @@DATE@@ "$today"
# @end
# @if history
  local history='\!'
  _promptly_offer @@HISTORY@@ "#${history@P}"
# @end
# @if level
  if [[ -n ${SHLVL-} && $SHLVL != *[!0-9]* && ${#SHLVL} -lt 6 ]] && (( 10#$SHLVL >= 2 )); then _promptly_offer @@LEVEL@@ "sh $SHLVL"; fi
# @end
# @if widgets
  PS1+="${slots[*]}"
}
# @end

_promptly_update() {
# @if status|pipeline
  local code=${1-$?}@@PIPELINE_CAPTURE@@
# @end
# @if pipeline
  if (( $# )); then results=("${@:2}"); fi
# @end
  if [[ ${COLUMNS:-80} != "$_promptly_cols" ]]@@INVALIDATE@@; then
    _promptly_layout "${COLUMNS:-80}"
  fi
  PS1=$_promptly_line _promptly_cursor=$_promptly_base
# @if widgets
  if (( _promptly_cols >= 48 )); then _promptly_widgets; fi
# @end
# @if duration
  _promptly_started=''
# @end
# @if status
  if [[ $code != 0 ]]; then
    PS1+=@@FAILURE@@
    if (( _promptly_cols > 2 )); then PS1+=' '; fi
    return 0
  fi
# @end
  PS1+=$_promptly_cue
  return 0
}

# Shift each hook by one index, including sparse arrays. Running first
# preserves the real pipeline vector before another hook can change it.
_promptly_install() {
  if [[ -v PROMPT_COMMAND && ${PROMPT_COMMAND@a} != *a* ]]; then _promptly_kind=scalar${PROMPT_COMMAND@a}
  elif declare -p PROMPT_COMMAND >/dev/null 2>&1; then _promptly_kind=array
  else _promptly_kind=unset
  fi
  local i k keys=("${!PROMPT_COMMAND[@]}")
  for ((i=${#keys[@]}-1; i>=0; i--)); do
    k=${keys[i]}
    PROMPT_COMMAND[k+1]=${PROMPT_COMMAND[k]}
    unset 'PROMPT_COMMAND[k]'
  done
  PROMPT_COMMAND[0]=_promptly_update
}

promptly_off() {
  local k before found=''
  for k in "${!PROMPT_COMMAND[@]}"; do
    if [ "${PROMPT_COMMAND[k]}" = _promptly_update ]; then
      found=1
      unset 'PROMPT_COMMAND[k]'
    elif [[ ${PROMPT_COMMAND[k]} == '_promptly_update;'* || ${PROMPT_COMMAND[k]} == _promptly_update$'\n'* ]]; then
      # A legacy plugin may have appended to element zero as a scalar.
      # Keep its command in place without evaluating it on removal.
      PROMPT_COMMAND[k]=${PROMPT_COMMAND[k]#_promptly_update?}
    elif [[ -n $found ]]; then
      PROMPT_COMMAND[k-1]=${PROMPT_COMMAND[k]}
      unset 'PROMPT_COMMAND[k]'
    fi
  done
  if [[ -n $found ]]; then
    if [[ $_promptly_kind == scalar* && ${#PROMPT_COMMAND[@]} == 1 && -v PROMPT_COMMAND ]]; then
      before=$PROMPT_COMMAND
      unset PROMPT_COMMAND
      PROMPT_COMMAND=$before
      if [[ $_promptly_kind == scalar*x* ]]; then export PROMPT_COMMAND; fi
    elif [[ $_promptly_kind == unset && ${#PROMPT_COMMAND[@]} == 0 ]]; then
      unset PROMPT_COMMAND
    fi
  fi
  if [[ -n ${_promptly_saved[2]} ]]; then PS1=${_promptly_saved[0]}; else unset PS1; fi
  if [[ -n ${_promptly_saved[3]} ]]; then PS2=${_promptly_saved[1]}; else unset PS2; fi
# @if duration
  if [[ -n ${_promptly_saved[5]} ]]; then PS0=${_promptly_saved[4]}; else unset PS0; fi
  unset _promptly_started _promptly_empty
# @end
  unset _promptly_active _promptly_kind _promptly_saved _promptly_literal
  unset _promptly_cols _promptly_line _promptly_cue _promptly_base _promptly_cursor
# @if user
  unset _promptly_name _promptly_user
# @end
# @if path
  unset _promptly_path _promptly_pwd _promptly_home
# @end
# @if widgets
  unset _promptly_values _promptly_styles
  unset -f _promptly_widgets _promptly_offer
# @end
# @if path|project|runtime|git|host|ssh|container|venv|pipeline
  unset -f _promptly_clip
# @end
# @if git|operation|project|runtime|stash
  unset _promptly_here _promptly_root _promptly_refresh
  unset -f _promptly_discover
# @end
# @if git|operation|runtime|stash
  unset -f _promptly_read
# @end
# @if project
  unset _promptly_project
# @end
# @if runtime
  unset _promptly_runtime
# @end
# @if stash
  unset -f _promptly_stash
# @end
  unset -f _promptly_layout _promptly_update promptly_off
  return 0
}

PS2=@@PS2@@
_promptly_install
unset -f _promptly_install
_promptly_update 0
