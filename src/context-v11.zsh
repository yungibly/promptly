# Native shell context. This code is included only when requested.
_promptly_detach() {
  emulate -L zsh
  precmd_functions=("${(@)precmd_functions:#_promptly_update}")
# @if duration
  preexec_functions=("${(@)preexec_functions:#_promptly_start}")
  unset _promptly_started _promptly_elapsed _promptly_realtime _promptly_timing
  unfunction _promptly_start
# @end
# @if git|operation|stash|project|runtime
  unset _promptly_here _promptly_meta _promptly_file _promptly_refresh
# @end
# @if git
  unset _promptly_head _promptly_git_width
# @end
# @if stash
  unset _promptly_stash_width
# @end
# @if runtime
  unset _promptly_runtime_width
# @end
# @if venv
  unset _promptly_venv
# @end
# @if pipeline|operation|duration|write
  unset _promptly_events
# @end
# @if git|operation|stash|runtime
  unfunction _promptly_read
# @end
  unfunction _promptly_update _promptly_detach
}

# @if duration
# Only use the native clock in arithmetic. Fall back to SECONDS if
# zsh/datetime is unavailable or a plain variable has taken its name.
typeset -gi _promptly_realtime=1 _promptly_timing=0
[[ ${(t)EPOCHREALTIME-} == *special* ]] ||
  zmodload -F zsh/datetime p:EPOCHREALTIME 2>/dev/null || _promptly_realtime=0
typeset -gF _promptly_started=0 _promptly_elapsed=0
_promptly_start() {
  (( _promptly_started = _promptly_realtime ? EPOCHREALTIME : SECONDS, _promptly_timing = 1 ))
}
typeset -ga preexec_functions
preexec_functions+=(_promptly_start)
# @end
# @if git|operation|stash|runtime
# Read one short line from a regular file. read -k keeps the partial result
# at EOF. Success means it filled the entire buffer, so discard that input.
_promptly_read() {
  REPLY=''
  [[ -f $1 && ! -L $1 ]] || return 1
  if builtin read -rk 4096 -u 0 REPLY 2>/dev/null < "$1"; then return 1; fi
  REPLY=${REPLY%$'\n'}
  REPLY=${REPLY%$'\r'}
  [[ -n $REPLY && $REPLY != *[[:cntrl:]]* ]]
}
# @end
# @if git|operation|stash|project|runtime
typeset -g _promptly_here='' _promptly_meta='' _promptly_file='' _promptly_refresh=0
# @end
# @if git
typeset -g _promptly_head=''
typeset -gi _promptly_git_width=0
# @end
# @if stash
typeset -gi _promptly_stash_width=0
# @end
# @if runtime
typeset -gi _promptly_runtime_width=0
# @end
# @if venv
typeset -g _promptly_venv=''
# @end
# @if pipeline|operation|duration|write
typeset -gi _promptly_events=0
# @end
_promptly_update() {
# @if pipeline
  # Capture all stage results before even emulate changes pipestatus.
  local stages="${(j:|:)pipestatus}"
# @end
  emulate -L zsh
  # An older export can share our RPROMPT expression but replaces the array.
  if [[ -z ${_promptly_active-} || ${RPROMPT-} != "${_promptly_rights[-1]-}" ]]; then
    _promptly_detach
    return 0
  fi
# @if pipeline|operation|duration|write
  # Leave the quiet slots alone until an event needs clearing.
  if (( _promptly_events )); then
    _promptly_events=0
# @end
# @if pipeline
    _promptly_rights[@@PIPELINE@@]=''
# @end
# @if operation
    _promptly_rights[@@OPERATION@@]=''
# @end
# @if duration
    _promptly_rights[@@DURATION@@]=''
# @end
# @if write
    _promptly_rights[@@WRITE@@]=''
# @end
# @if pipeline|operation|duration|write
  fi
# @end
# @if pipeline
  if [[ $stages == *'|'* && $stages == *[1-9]* ]]; then
    _promptly_rights[@@PIPELINE@@]="  %F{@@ACCENT@@}pipe %16>@@ELLIPSIS@@>${stages}%>>%f"
    _promptly_events=$(( 7 + (${#stages} > 16 ? 16 : ${#stages}) ))
  fi
# @end
# @if duration
  if (( _promptly_timing &&
        (_promptly_elapsed = (_promptly_realtime ? EPOCHREALTIME : SECONDS) - _promptly_started) >= 2 )); then
    local -i seconds=$(( _promptly_elapsed + 0.5 ))
    local took=${seconds}s
    (( seconds >= 60 )) && took="$(( seconds / 60 ))m$(( seconds % 60 ))s"
    _promptly_rights[@@DURATION@@]="  %F{@@ACCENT@@}${took}%f"
    (( _promptly_events += 2 + ${#took} ))
  fi
  _promptly_timing=0
# @end
# @if git|operation|stash|project|runtime
  # Cache a directory or a pointer file. Its type check also detects
  # removals and replacements. Recheck intermediate parents every 5s.
  if [[ $PWD != "$_promptly_here" || ( $_promptly_meta != .git && $_promptly_file != .git && -e .git ) ||
        ( -n $_promptly_meta && ! -d $_promptly_meta ) ||
        ( -n $_promptly_file && ( ! -e $_promptly_file || -d $_promptly_file ) ) ]] ||
      (( SECONDS >= _promptly_refresh )); then
    _promptly_here=$PWD _promptly_meta='' _promptly_file='' _promptly_refresh=$(( SECONDS + 5 ))
    local dir=$PWD
    local -i depth=64
# @end
# @if project|runtime
    local project='' tool='' pin=''
# @end
# @if git|operation|stash|project|runtime
    while (( depth-- >= 0 )); do
# @end
# @if project|runtime
      # Prefer version files. A package in a monorepo can inherit a pin
      # for its own toolchain from a parent up to the checkout boundary.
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
# @if git|operation|stash|project|runtime
      if [[ -e $dir/.git ]]; then
        # At the checkout root all probes can use a short relative path.
        local dot=$dir/.git
        [[ $dir == "$PWD" ]] && dot=.git
        if [[ -d $dot ]]; then _promptly_meta=$dot; else _promptly_file=$dot; fi
        break
      fi
      [[ $dir == / ]] && break
      dir=${dir:h}
    done
# @end
# @if project
    _promptly_rights[@@PROJECT@@]=''
    [[ -z $project && -n $_promptly_meta$_promptly_file ]] && project=$dir
    local name=${project:t}
    if [[ -n $name && $name != *[[:cntrl:]]* ]]; then
      _promptly_rights[@@PROJECT@@]="  %F{@@INK@@}project %14>@@ELLIPSIS@@>${name//\%/%%}%>>%f"
    fi
# @end
# @if runtime
    _promptly_rights[@@RUNTIME@@]=''
    _promptly_runtime_width=0
    if [[ -n $tool ]]; then
      local REPLY=''
      if [[ -n $pin ]] && _promptly_read "$pin" &&
          [[ ${#REPLY} -le 64 && $REPLY == [[:alnum:]]* && $REPLY != *[^[:alnum:].+/_*-]* ]]; then
        tool+=" $REPLY"
      fi
      _promptly_rights[@@RUNTIME@@]="  %F{@@ACCENT@@}%16>@@ELLIPSIS@@>${tool}%>>%f"
      _promptly_runtime_width=18
      [[ $tool != *[^[:ascii:]]* && ${#tool} -lt 16 ]] && _promptly_runtime_width=$(( 2 + ${#tool} ))
    fi
# @end
# @if git|operation|stash|project|runtime
  fi
# @end
# @if git|operation|stash
  # Re-read worktree pointers, HEAD and operation state even on cache hits.
  local REPLY='' meta=$_promptly_meta head=''
  if [[ -n $_promptly_file ]]; then
    if _promptly_read "$_promptly_file" && [[ $REPLY == 'gitdir: '?* ]]; then
      meta=${REPLY#gitdir: }
      [[ $meta == /* ]] || meta=${_promptly_file:h}/$meta
    fi
  fi
# @end
# @if git
  # Compare the bounded raw HEAD first. A checkout can replace it in the
  # same clock tick, and the usual unchanged case needs no parsing.
  if [[ -n $meta && -f $meta/HEAD && ! -L $meta/HEAD ]]; then
    builtin read -rk 4096 -u 0 head 2>/dev/null < "$meta/HEAD" && head=''
  fi
  if [[ $head != "$_promptly_head" ]]; then
    _promptly_head=$head
    _promptly_rights[@@GIT@@]=''
    _promptly_git_width=0
    local branch=''
    head=${head%$'\n'}
    head=${head%$'\r'}
    if [[ $head == 'ref: refs/heads/'?* && $head != *[[:cntrl:]]* ]]; then
      branch=${head#ref: refs/heads/}
      if (( ${#branch} > 16 )) && [[ $branch == */* ]]; then branch=${branch:t}; fi
    elif [[ ( ${#head} == 40 || ${#head} == 64 ) && $head != *[^[:xdigit:]]* ]]; then
      branch=@${head[1,7]}
    fi
    if [[ -n $branch ]]; then
      _promptly_rights[@@GIT@@]="  %F{@@INK@@}git %16<@@ELLIPSIS@@<${branch//\%/%%}%<<%f"
      _promptly_git_width=22
      [[ $branch != *[^[:ascii:]]* && ${#branch} -lt 16 ]] && _promptly_git_width=$(( 6 + ${#branch} ))
    fi
  fi
# @end
# @if operation
  if [[ -n $meta ]]; then
    local op='' step='' total=''
    if [[ -d $meta/rebase-merge ]]; then
      op=rebase step=$meta/rebase-merge/msgnum total=$meta/rebase-merge/end
    elif [[ -d $meta/rebase-apply ]]; then
      op=rebase step=$meta/rebase-apply/next total=$meta/rebase-apply/last
      [[ -f $meta/rebase-apply/applying ]] && op=am
    elif [[ -f $meta/REBASE_HEAD ]]; then op=rebase
    elif [[ -f $meta/MERGE_HEAD ]]; then op=merge
    elif [[ -f $meta/CHERRY_PICK_HEAD ]]; then op=pick
    elif [[ -f $meta/REVERT_HEAD ]]; then op=revert
    elif [[ -f $meta/BISECT_LOG || -f $meta/BISECT_START ]]; then op=bisect
    fi
    if [[ -n $step ]] && _promptly_read "$step" && [[ ${#REPLY} -le 5 && $REPLY == <1-99999> ]]; then
      local current=$REPLY
      if _promptly_read "$total" && [[ ${#REPLY} -le 5 && $REPLY == <1-99999> ]]; then op+=" $current/$REPLY"; fi
    fi
    if [[ -n $op ]]; then
      _promptly_rights[@@OPERATION@@]="  %F{@@ACCENT@@}${op}%f"
      (( _promptly_events += 2 + ${#op} ))
    fi
  fi
# @end
# @if venv
  if [[ ${VIRTUAL_ENV:-${CONDA_DEFAULT_ENV-}} != "$_promptly_venv" ]]; then
    _promptly_venv=${VIRTUAL_ENV:-${CONDA_DEFAULT_ENV-}}
    _promptly_rights[@@VENV@@]=''
    if [[ -n $_promptly_venv && $_promptly_venv != *[[:cntrl:]]* ]]; then
      local envname=${_promptly_venv:t}
      _promptly_rights[@@VENV@@]="  %F{@@ACCENT@@}py %12>@@ELLIPSIS@@>${envname//\%/%%}%>>%f"
    fi
  fi
# @end
# @if env
  _promptly_rights[@@ENV@@]=''
  if [[ -n ${DIRENV_DIR-} ]]; then _promptly_rights[@@ENV@@]='  %F{@@ACCENT@@}direnv%f'
  elif [[ -n ${IN_NIX_SHELL-} ]]; then _promptly_rights[@@ENV@@]='  %F{@@ACCENT@@}nix%f'
  fi
# @end
# @if container
  _promptly_rights[@@CONTAINER@@]=''
  local box=${container-}
  if [[ ${DEVCONTAINER-} == (true|1) || ${REMOTE_CONTAINERS-} == (true|1) ]]; then box=devcontainer
  elif [[ ${CODESPACES-} == true ]]; then box=codespace
  fi
  if [[ $box == [[:alpha:]]* && $box != *[^[:alnum:]_.-]* ]]; then
    _promptly_rights[@@CONTAINER@@]="  %F{@@INK@@}%14>@@ELLIPSIS@@>${box}%>>%f"
  fi
# @end
# @if write
  if [[ ! -w . ]]; then
    _promptly_rights[@@WRITE@@]='  %F{@@ACCENT@@}read-only%f'
    (( _promptly_events += 11 ))
  fi
# @end
# @if stash
  if (( _promptly_stash_width )); then
    _promptly_rights[@@STASH@@]=''
    _promptly_stash_width=0
  fi
  # Linked checkouts keep their own HEAD but share the stash reflog.
  local common=$meta
  if [[ -n $meta && -e $meta/commondir ]]; then
    if _promptly_read "$meta/commondir"; then
      common=$REPLY
      [[ $common == /* ]] || common=$meta/$common
    else
      common=''
    fi
  fi
  if [[ -n $common ]]; then
    local log=$common/logs/refs/stash stash=''
    if [[ -f $log && ! -L $log ]]; then
      # Read at most 4 KiB. A full buffer proves presence, not a count.
      # Keep the raw entries local and display only the array length.
      unsetopt multibyte
      local raw=''
      if builtin read -rk 4096 -u 0 raw 2>/dev/null < "$log"; then
        stash=stash
      elif [[ -n $raw ]]; then
        local -a entries=( ${(f)raw} )
        (( $#entries )) && stash="stash $#entries"
      fi
    fi
    if [[ -z $stash && -f $common/refs/stash && ! -L $common/refs/stash && -s $common/refs/stash ]]; then
      stash=stash
    fi
    if [[ -n $stash ]]; then
      _promptly_rights[@@STASH@@]="  %F{@@INK@@}${stash}%f"
      _promptly_stash_width=$(( 2 + ${#stash} ))
    fi
  fi
# @end
  return 0
}
# Reserve the last entry to recognize our own array across prompt switches.
_promptly_rights+=("$RPROMPT")
typeset -ga precmd_functions
precmd_functions+=(_promptly_update)
_promptly_update
