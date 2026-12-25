# Native shell context. This code is included only when requested.
_promptly_detach() {
  emulate -L zsh
  precmd_functions=("${(@)precmd_functions:#_promptly_update}")
# @if duration
  preexec_functions=("${(@)preexec_functions:#_promptly_start}")
  unset _promptly_started
  unfunction _promptly_start
# @end
# @if git|operation|project|runtime
  unset _promptly_here _promptly_root _promptly_refresh
# @end
# @if git
  unset _promptly_head _promptly_git_width
# @end
# @if runtime
  unset _promptly_runtime_width
# @end
# @if pipeline|operation|duration|write
  unset _promptly_events
# @end
# @if git|operation|runtime
  unfunction _promptly_read
# @end
  unfunction _promptly_update _promptly_detach
}

# @if duration
# SECONDS remains available on shells built without zsh/datetime.
(( ${+EPOCHREALTIME} )) || zmodload -F zsh/datetime p:EPOCHREALTIME 2>/dev/null || true
typeset -g _promptly_started=''
_promptly_start() {
  typeset -g _promptly_started=${EPOCHREALTIME:-$SECONDS}
}
typeset -ga preexec_functions
preexec_functions+=(_promptly_start)
# @end
# @if git|operation|runtime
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
# @if git|operation|project|runtime
typeset -g _promptly_here='' _promptly_root='' _promptly_refresh=0
# @end
# @if git
typeset -g _promptly_head=''
typeset -gi _promptly_git_width=0
# @end
# @if runtime
typeset -gi _promptly_runtime_width=0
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
  _promptly_events=0
# @end
# @if pipeline
  _promptly_rights[@@PIPELINE@@]=''
  if [[ $stages == *'|'* && $stages == *[1-9]* ]]; then
    _promptly_rights[@@PIPELINE@@]="  %F{@@ACCENT@@}pipe %16>@@ELLIPSIS@@>${stages}%>>%f"
    _promptly_events=$(( 7 + (${#stages} > 16 ? 16 : ${#stages}) ))
  fi
# @end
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
      (( _promptly_events += 2 + ${#took} ))
    fi
  fi
# @end
# @if git|operation|runtime
  local REPLY
# @end
# @if git|operation|project|runtime
  # Share a bounded ancestor walk. Notice cd, git init here and a removed
  # checkout immediately. Recheck intermediate parents and markers every 5s.
  if [[ $PWD != "$_promptly_here" || ( $_promptly_root != "$PWD" && -e .git ) ||
        ( -n $_promptly_root && ! -e $_promptly_root/.git ) ]] || (( SECONDS >= _promptly_refresh )); then
    _promptly_here=$PWD _promptly_root='' _promptly_refresh=$(( SECONDS + 5 ))
    local dir=$PWD
    local -i depth=64
# @end
# @if project|runtime
    local project='' tool='' pin=''
# @end
# @if git|operation|project|runtime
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
# @if git|operation|project|runtime
      if [[ -e $dir/.git ]]; then _promptly_root=$dir; break; fi
      [[ $dir == / ]] && break
      dir=${dir:h}
    done
# @end
# @if project
    _promptly_rights[@@PROJECT@@]=''
    local name=${project:-$_promptly_root}
    name=${name:t}
    if [[ -n $name && $name != *[[:cntrl:]]* ]]; then
      _promptly_rights[@@PROJECT@@]="  %F{@@INK@@}project %14>@@ELLIPSIS@@>${name//\%/%%}%>>%f"
    fi
# @end
# @if runtime
    _promptly_rights[@@RUNTIME@@]=''
    _promptly_runtime_width=0
    if [[ -n $tool ]]; then
      if [[ -n $pin ]] && _promptly_read "$pin" &&
          [[ ${#REPLY} -le 64 && $REPLY == [[:alnum:]]* && $REPLY != *[^[:alnum:].+/_*-]* ]]; then
        tool+=" $REPLY"
      fi
      _promptly_rights[@@RUNTIME@@]="  %F{@@ACCENT@@}%16>@@ELLIPSIS@@>${tool}%>>%f"
      _promptly_runtime_width=18
      [[ $tool != *[^[:ascii:]]* && ${#tool} -lt 16 ]] && _promptly_runtime_width=$(( 2 + ${#tool} ))
    fi
# @end
# @if git|operation|project|runtime
  fi
# @end
# @if git|operation
  # Re-read worktree pointers, HEAD and operation state even on cache hits.
  local meta=''
  if [[ -n $_promptly_root ]]; then
    meta=$_promptly_root/.git
    if [[ ! -d $meta ]]; then
      if _promptly_read "$meta" && [[ $REPLY == 'gitdir: '?* ]]; then
        meta=${REPLY#gitdir: }
        [[ $meta == /* ]] || meta=$_promptly_root/$meta
      else
        meta=''
      fi
    fi
  fi
# @end
# @if git
  # Compare the bounded raw HEAD first. A checkout can replace it in the
  # same clock tick, and the usual unchanged case needs no parsing.
  local head=''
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
  _promptly_rights[@@OPERATION@@]=''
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
  local envdir=${VIRTUAL_ENV:-${CONDA_DEFAULT_ENV-}}
  _promptly_rights[@@VENV@@]=''
  if [[ -n $envdir && $envdir != *[[:cntrl:]]* ]]; then
    local envname=${envdir:t}
    _promptly_rights[@@VENV@@]="  %F{@@ACCENT@@}py %12>@@ELLIPSIS@@>${envname//\%/%%}%>>%f"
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
  _promptly_rights[@@WRITE@@]=''
  if [[ ! -w . ]]; then
    _promptly_rights[@@WRITE@@]='  %F{@@ACCENT@@}read-only%f'
    (( _promptly_events += 11 ))
  fi
# @end
  return 0
}
# Reserve the last entry to recognize our own array across prompt switches.
_promptly_rights+=("$RPROMPT")
typeset -ga precmd_functions
precmd_functions+=(_promptly_update)
_promptly_update
