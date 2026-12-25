# Promptly / standalone generative zsh prompt
# Recipe: {"version":11,"seed":"dusk/12","style":"compose","palette":"generated","complexity":4,"glyphs":"unicode","label":"","background":"dark","user":false,"pathDepth":1,"widgets":["status","pipeline","git","operation","duration","runtime","venv","write","jobs"],"info":true,"material":"rounded","alphabet":"geometric","symmetry":"none","height":1,"density":0.562,"ornamentSeed":"dusk/12","engine":"ticket","spread":0.794,"fragments":4,"connectivity":0.429,"weight":0.982,"artSeed":"dusk/12","layoutSeed":"dusk/12","roleSeed":"dusk/12","motifSeed":"dusk/12","interactionSeed":"dusk/12","fragmentSeeds":{},"colorSeed":"dusk/12","colors":["#846b85","#c58292","#ec96f1","#f67d46","#90d4ff","#f3e9f4","#382938"],"colorProgram":{"generator":"chromatic-relationships/2","space":"oklch","baseHue":325.123214,"hueSpread":78.702058,"counter":-88.055133,"chroma":0.154614,"referenceBackground":"#242733","surfaceIndex":6,"roles":[{"role":"quiet","lightness":0.56,"chroma":0.049476,"hue":325.123214,"hex":"#846b85"},{"role":"line","lightness":0.68,"chroma":0.085037,"hue":4.474243,"hex":"#c58292"},{"role":"accent1","lightness":0.79,"chroma":0.154614,"hue":325.123214,"hex":"#ec96f1"},{"role":"accent2","lightness":0.72,"chroma":0.16389,"hue":43.825272,"hex":"#f67d46"},{"role":"accent3","lightness":0.84,"chroma":0.091414,"hue":237.068081,"hex":"#90d4ff"},{"role":"text","lightness":0.945,"chroma":0.018,"hue":325.123214,"hex":"#f3e9f4"},{"role":"surface","lightness":0.305,"chroma":0.032554,"hue":325.123214,"hex":"#382938"}]}}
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
typeset -ga _promptly_sizes=(1 1 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 5 5 5 5 5 5 7 7 7 9 9 9 11 11 11 11 11 11 11 13 13 13 13 13 13 15 15 15 15 17)
typeset -ga _promptly_limits=(0 0 0 0 14 0 12 0 15 0 18 0 22 0 24 0 28 0)
typeset -ga _promptly_frames=(
  $'%{\e[38;2;144;212;255m%}%(?.>.%{\e[38;2;255;131;153m%}!)%{\e[0m%}'
  $'%{\e[38;2;144;212;255m%}%(?.>.%{\e[38;2;255;131;153m%}!)%{\e[0m%}'
  $'%{\e[38;2;144;212;255m%}%(?.>.%{\e[38;2;255;131;153m%}!) %{\e[0m%}'
  $'%{\e[38;2;144;212;255m%}%(?.>.%{\e[38;2;255;131;153m%}!) %{\e[0m%}'
  $'%{\e[1;38;2;243;233;244m%}%14<…<%1~%<<%{\e[0m%} %{\e[38;2;144;212;255m%}%(?.».%{\e[38;2;255;131;153m%}!) %{\e[0m%}'
  $'%{\e[1;38;2;243;233;244m%}%14<…<%1~%<<%{\e[0m%} %{\e[38;2;144;212;255m%}%(?.».%{\e[38;2;255;131;153m%}!) %{\e[0m%}'
  $'%{\e[48;2;85;59;85;38;2;85;59;85m%} %{\e[1;38;2;236;150;241m%}%12<…<%1~%<<%{\e[0;48;2;85;59;85;38;2;85;59;85m%} %{\e[38;2;197;130;146m%}┊%{\e[48;2;236;150;241;38;2;56;41;56m%}⠊⠒⣿⠊⠿%{\e[49m%} %{\e[38;2;144;212;255m%}%(?.».%{\e[38;2;255;131;153m%}!) %{\e[0m%}'
  $'%{\e[38;2;197;130;146m%}▖%{\e[38;2;236;150;241m%}┆ %{\e[1;38;2;243;233;244m%}%17<…<%1~%<<%{\e[0m%} %{\e[38;2;144;212;255m%}%(?.».%{\e[38;2;255;131;153m%}!) %{\e[0m%}'
  $'%{\e[48;2;85;59;85;38;2;85;59;85m%} %{\e[1;38;2;236;150;241m%}%15<…<%1~%<<%{\e[0;48;2;85;59;85;38;2;85;59;85m%} %{\e[38;2;197;130;146m%}┊%{\e[48;2;236;150;241;38;2;56;41;56m%}⠊⠒⣿⠊⠿%{\e[49m%} %{\e[38;2;144;212;255m%}%(?.».%{\e[38;2;255;131;153m%}!) %{\e[0m%}'
  $'%{\e[38;2;197;130;146m%}▖%{\e[38;2;236;150;241m%}┆ %{\e[1;38;2;243;233;244m%}%20<…<%1~%<<%{\e[0m%} %{\e[38;2;144;212;255m%}%(?.».%{\e[38;2;255;131;153m%}!) %{\e[0m%}'
  $'%{\e[48;2;85;59;85;38;2;85;59;85m%} %{\e[1;38;2;236;150;241m%}%18<…<%1~%<<%{\e[0;48;2;85;59;85;38;2;85;59;85m%} %{\e[38;2;197;130;146m%}┊%{\e[48;2;236;150;241;38;2;56;41;56m%}⠊⠒⣿⠊⠿%{\e[49m%} %{\e[38;2;144;212;255m%}%(?.».%{\e[38;2;255;131;153m%}!) %{\e[0m%}'
  $'%{\e[38;2;197;130;146m%}▖%{\e[38;2;236;150;241m%}┆ %{\e[1;38;2;243;233;244m%}%23<…<%1~%<<%{\e[0m%} %{\e[38;2;144;212;255m%}%(?.».%{\e[38;2;255;131;153m%}!) %{\e[0m%}'
  $'%{\e[48;2;85;59;85;38;2;85;59;85m%} %{\e[1;38;2;236;150;241m%}%22<…<%1~%<<%{\e[0;48;2;85;59;85;38;2;85;59;85m%} %{\e[38;2;197;130;146m%}┊%{\e[48;2;236;150;241;38;2;56;41;56m%}⠊⠒⣿⠊⠿%{\e[49m%} %{\e[38;2;144;212;255m%}%(?.».%{\e[38;2;255;131;153m%}!) %{\e[0m%}'
  $'%{\e[38;2;197;130;146m%}▖%{\e[38;2;236;150;241m%}┆ %{\e[1;38;2;243;233;244m%}%26<…<%1~%<<%{\e[0m%} %{\e[38;2;144;212;255m%}%(?.».%{\e[38;2;255;131;153m%}!) %{\e[0m%}'
  $'%{\e[48;2;85;59;85;38;2;85;59;85m%} %{\e[1;38;2;236;150;241m%}%24<…<%1~%<<%{\e[0;48;2;85;59;85;38;2;85;59;85m%} %{\e[38;2;197;130;146m%}┊%{\e[48;2;236;150;241;38;2;56;41;56m%}⠊⠒⣿⠊⠿%{\e[49m%} %{\e[38;2;144;212;255m%}%(?.».%{\e[38;2;255;131;153m%}!) %{\e[0m%}'
  $'%{\e[38;2;197;130;146m%}▖%{\e[38;2;236;150;241m%}┆ %{\e[1;38;2;243;233;244m%}%32<…<%1~%<<%{\e[0m%} %{\e[38;2;144;212;255m%}%(?.».%{\e[38;2;255;131;153m%}!) %{\e[0m%}'
  $'%{\e[48;2;85;59;85;38;2;85;59;85m%} %{\e[1;38;2;236;150;241m%}%28<…<%1~%<<%{\e[0;48;2;85;59;85;38;2;85;59;85m%} %{\e[38;2;197;130;146m%}┊%{\e[48;2;236;150;241;38;2;56;41;56m%}⠊⠒⣿⠊⠿%{\e[49m%} %{\e[38;2;144;212;255m%}%(?.».%{\e[38;2;255;131;153m%}!) %{\e[0m%}'
  $'%{\e[38;2;197;130;146m%}▖%{\e[38;2;236;150;241m%}┆ %{\e[1;38;2;243;233;244m%}%34<…<%1~%<<%{\e[0m%} %{\e[38;2;144;212;255m%}%(?.».%{\e[38;2;255;131;153m%}!) %{\e[0m%}'
)
typeset -ga _promptly_rights=( '' '%(?..  %F{#ff8399}exit %?%f)' '' '' '' '' '' '' '' '%(1j.  %F{#f67d46}%j job%(2j.s.)%f.)' )

promptly_off() {
  (( ${+functions[_promptly_detach]} )) && _promptly_detach
  PROMPT=$_promptly_saved[1] RPROMPT=$_promptly_saved[2] PS2=$_promptly_saved[3]
  [[ $_promptly_saved[4] == on ]] && setopt promptpercent || unsetopt promptpercent
  [[ $_promptly_saved[5] == on ]] && setopt promptsubst || unsetopt promptsubst
  [[ $_promptly_saved[6] == on ]] && setopt promptbang || unsetopt promptbang
  [[ $_promptly_saved[7] == on ]] && setopt multibyte || unsetopt multibyte
  unset _promptly_active _promptly_saved _promptly_frames _promptly_rows _promptly_rights _promptly_w _promptly_sizes _promptly_limits
  unset -m '_promptly_text<->' || true
  unfunction promptly_off
  return 0
}

setopt promptpercent promptsubst multibyte
unsetopt promptbang
PROMPT='${_promptly_frames[(_promptly_w=_promptly_sizes[COLUMNS>57?57:COLUMNS<1?1:COLUMNS],_promptly_w+(${(m)#${(%):-%1~}}>_promptly_limits[_promptly_w]))]}'
RPROMPT='${_promptly_rights[COLUMNS>=48?2:1]}${_promptly_rights[COLUMNS>=48?3:1]}${_promptly_rights[COLUMNS>=51+_promptly_events+_promptly_git_width?4:1]}${_promptly_rights[COLUMNS>=48?5:1]}${_promptly_rights[COLUMNS>=48?6:1]}${_promptly_rights[COLUMNS>=51+_promptly_events+_promptly_git_width+_promptly_runtime_width?7:1]}${_promptly_rights[COLUMNS>=68+_promptly_events+_promptly_git_width+_promptly_runtime_width?8:1]}${_promptly_rights[COLUMNS>=48?9:1]}${_promptly_rights[COLUMNS>=48?10:1]}'
PS2='%F{#c58292}... %f'
# Native shell context. This code is included only when requested.
_promptly_detach() {
  emulate -L zsh
  precmd_functions=("${(@)precmd_functions:#_promptly_update}")
  preexec_functions=("${(@)preexec_functions:#_promptly_start}")
  unset _promptly_started _promptly_elapsed _promptly_realtime _promptly_timing
  unfunction _promptly_start
  unset _promptly_here _promptly_meta _promptly_file _promptly_refresh
  unset _promptly_head _promptly_git_width
  unset _promptly_runtime_width
  unset _promptly_venv
  unset _promptly_events
  unfunction _promptly_read
  unfunction _promptly_update _promptly_detach
}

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
typeset -g _promptly_here='' _promptly_meta='' _promptly_file='' _promptly_refresh=0
typeset -g _promptly_head=''
typeset -gi _promptly_git_width=0
typeset -gi _promptly_runtime_width=0
typeset -g _promptly_venv=''
typeset -gi _promptly_events=0
_promptly_update() {
  # Capture all stage results before even emulate changes pipestatus.
  local stages="${(j:|:)pipestatus}"
  emulate -L zsh
  # An older export can share our RPROMPT expression but replaces the array.
  if [[ -z ${_promptly_active-} || ${RPROMPT-} != "${_promptly_rights[-1]-}" ]]; then
    _promptly_detach
    return 0
  fi
  # Leave the quiet slots alone until an event needs clearing.
  if (( _promptly_events )); then
    _promptly_events=0
    _promptly_rights[3]=''
    _promptly_rights[5]=''
    _promptly_rights[6]=''
    _promptly_rights[9]=''
  fi
  if [[ $stages == *'|'* && $stages == *[1-9]* ]]; then
    _promptly_rights[3]="  %F{#f67d46}pipe %16>…>${stages}%>>%f"
    _promptly_events=$(( 7 + (${#stages} > 16 ? 16 : ${#stages}) ))
  fi
  if (( _promptly_timing &&
        (_promptly_elapsed = (_promptly_realtime ? EPOCHREALTIME : SECONDS) - _promptly_started) >= 2 )); then
    local -i seconds=$(( _promptly_elapsed + 0.5 ))
    local took=${seconds}s
    (( seconds >= 60 )) && took="$(( seconds / 60 ))m$(( seconds % 60 ))s"
    _promptly_rights[6]="  %F{#f67d46}${took}%f"
    (( _promptly_events += 2 + ${#took} ))
  fi
  _promptly_timing=0
  # Cache a directory or a pointer file. Its type check also detects
  # removals and replacements. Recheck intermediate parents every 5s.
  if [[ $PWD != "$_promptly_here" || ( $_promptly_meta != .git && $_promptly_file != .git && -e .git ) ||
        ( -n $_promptly_meta && ! -d $_promptly_meta ) ||
        ( -n $_promptly_file && ( ! -e $_promptly_file || -d $_promptly_file ) ) ]] ||
      (( SECONDS >= _promptly_refresh )); then
    _promptly_here=$PWD _promptly_meta='' _promptly_file='' _promptly_refresh=$(( SECONDS + 5 ))
    local dir=$PWD
    local -i depth=64
    local project='' tool='' pin=''
    while (( depth-- >= 0 )); do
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
    _promptly_rights[7]=''
    _promptly_runtime_width=0
    if [[ -n $tool ]]; then
      local REPLY=''
      if [[ -n $pin ]] && _promptly_read "$pin" &&
          [[ ${#REPLY} -le 64 && $REPLY == [[:alnum:]]* && $REPLY != *[^[:alnum:].+/_*-]* ]]; then
        tool+=" $REPLY"
      fi
      _promptly_rights[7]="  %F{#f67d46}%16>…>${tool}%>>%f"
      _promptly_runtime_width=18
      [[ $tool != *[^[:ascii:]]* && ${#tool} -lt 16 ]] && _promptly_runtime_width=$(( 2 + ${#tool} ))
    fi
  fi
  # Re-read worktree pointers, HEAD and operation state even on cache hits.
  local REPLY='' meta=$_promptly_meta head=''
  if [[ -n $_promptly_file ]]; then
    if _promptly_read "$_promptly_file" && [[ $REPLY == 'gitdir: '?* ]]; then
      meta=${REPLY#gitdir: }
      [[ $meta == /* ]] || meta=${_promptly_file:h}/$meta
    fi
  fi
  # Compare the bounded raw HEAD first. A checkout can replace it in the
  # same clock tick, and the usual unchanged case needs no parsing.
  if [[ -n $meta && -f $meta/HEAD && ! -L $meta/HEAD ]]; then
    builtin read -rk 4096 -u 0 head 2>/dev/null < "$meta/HEAD" && head=''
  fi
  if [[ $head != "$_promptly_head" ]]; then
    _promptly_head=$head
    _promptly_rights[4]=''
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
      _promptly_rights[4]="  %F{#ec96f1}git %16<…<${branch//\%/%%}%<<%f"
      _promptly_git_width=22
      [[ $branch != *[^[:ascii:]]* && ${#branch} -lt 16 ]] && _promptly_git_width=$(( 6 + ${#branch} ))
    fi
  fi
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
      _promptly_rights[5]="  %F{#f67d46}${op}%f"
      (( _promptly_events += 2 + ${#op} ))
    fi
  fi
  if [[ ${VIRTUAL_ENV:-${CONDA_DEFAULT_ENV-}} != "$_promptly_venv" ]]; then
    _promptly_venv=${VIRTUAL_ENV:-${CONDA_DEFAULT_ENV-}}
    _promptly_rights[8]=''
    if [[ -n $_promptly_venv && $_promptly_venv != *[[:cntrl:]]* ]]; then
      local envname=${_promptly_venv:t}
      _promptly_rights[8]="  %F{#f67d46}py %12>…>${envname//\%/%%}%>>%f"
    fi
  fi
  if [[ ! -w . ]]; then
    _promptly_rights[9]='  %F{#f67d46}read-only%f'
    (( _promptly_events += 11 ))
  fi
  return 0
}
# Reserve the last entry to recognize our own array across prompt switches.
_promptly_rights+=("$RPROMPT")
typeset -ga precmd_functions
precmd_functions+=(_promptly_update)
_promptly_update
