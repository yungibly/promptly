# Promptly / standalone generative zsh prompt
# Recipe: {"version":11,"seed":"silks/19","style":"compose","palette":"generated","complexity":3,"glyphs":"unicode","label":"","background":"dark","user":true,"pathDepth":0,"widgets":["status","git"],"info":true,"material":"rounded","alphabet":"granular","symmetry":"none","height":1,"density":0.478,"ornamentSeed":"silks/19","engine":"tide","spread":0.223,"fragments":1,"connectivity":0,"weight":0.624,"artSeed":"silks/19","layoutSeed":"silks/19","roleSeed":"silks/19","motifSeed":"silks/19","interactionSeed":"silks/19","fragmentSeeds":{},"colorSeed":"silks/19","colors":["#7c6e87","#9f8fbe","#d3a3f8","#a594f3","#f2adff","#f0eaf6","#332b3a"],"colorProgram":{"generator":"chromatic-relationships/2","space":"oklch","baseHue":309.368176,"hueSpread":-18.872044,"counter":11.733266,"chroma":0.127837,"referenceBackground":"#242733","surfaceIndex":6,"roles":[{"role":"quiet","lightness":0.56,"chroma":0.040908,"hue":309.368176,"hex":"#7c6e87"},{"role":"line","lightness":0.68,"chroma":0.07031,"hue":299.932154,"hex":"#9f8fbe"},{"role":"accent1","lightness":0.79,"chroma":0.127837,"hue":309.368176,"hex":"#d3a3f8"},{"role":"accent2","lightness":0.72,"chroma":0.135507,"hue":290.496132,"hex":"#a594f3"},{"role":"accent3","lightness":0.84,"chroma":0.132812,"hue":321.101442,"hex":"#f2adff"},{"role":"text","lightness":0.945,"chroma":0.018,"hue":309.368176,"hex":"#f0eaf6"},{"role":"surface","lightness":0.305,"chroma":0.02934,"hue":309.368176,"hex":"#332b3a"}]}}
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
typeset -ga _promptly_sizes=(1 1 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 7 7 7 7 7 7 10 10 10 13 13 13 16 16 16 16 16 16 16 19 19 19 19 19 19 22 22 22 22 22 25)
typeset -ga _promptly_limits=(0 0 0 0 0 0 9 0 0 10 0 0 10 0 0 13 0 0 17 0 0 19 0 0 22 0 0)
typeset -ga _promptly_frames=(
  $'%{\e[38;2;242;173;255m%}%(?.>.%{\e[38;2;255;131;153m%}!)%{\e[0m%}'
  $'%{\e[38;2;242;173;255m%}%(?.>.%{\e[38;2;255;131;153m%}!)%{\e[0m%}'
  $'%{\e[38;2;242;173;255m%}%(?.>.%{\e[38;2;255;131;153m%}!)%{\e[0m%}'
  $'%{\e[38;2;242;173;255m%}%(?.>.%{\e[38;2;255;131;153m%}!) %{\e[0m%}'
  $'%{\e[38;2;242;173;255m%}%(?.>.%{\e[38;2;255;131;153m%}!) %{\e[0m%}'
  $'%{\e[38;2;242;173;255m%}%(?.>.%{\e[38;2;255;131;153m%}!) %{\e[0m%}'
  $'%{\e[38;2;211;163;248m%}%4>…>%n%>> %{\e[1;38;2;240;234;246m%}%9<…<%1~%<<%{\e[0m%} %{\e[38;2;242;173;255m%}%(?.».%{\e[38;2;255;131;153m%}!) %{\e[0m%}'
  $'%{\e[38;2;211;163;248m%}%4>…>%n%>> %{\e[1;38;2;240;234;246m%}%9<…<%1~%<<%{\e[0m%} %{\e[38;2;242;173;255m%}%(?.».%{\e[38;2;255;131;153m%}!) %{\e[0m%}'
  $'%{\e[38;2;211;163;248m%}%4>…>%n%>> %{\e[1;38;2;240;234;246m%}%9<…<%1~%<<%{\e[0m%} %{\e[38;2;242;173;255m%}%(?.».%{\e[38;2;255;131;153m%}!) %{\e[0m%}'
  $'%{\e[38;2;159;143;190m%}⣀%{\e[38;2;211;163;248m%}⠞ %6>…>%n%>> %{\e[1;38;2;240;234;246m%}%10<…<%1~%<<%{\e[0m%} %{\e[38;2;242;173;255m%}%(?.».%{\e[38;2;255;131;153m%}!) %{\e[0m%}'
  $'%{\e[38;2;159;143;190m%}⣀%{\e[38;2;211;163;248m%}⠞ %6>…>%n%>> %{\e[1;38;2;240;234;246m%}%10<…<%1~%<<%{\e[0m%} %{\e[38;2;242;173;255m%}%(?.».%{\e[38;2;255;131;153m%}!) %{\e[0m%}'
  $'%{\e[38;2;159;143;190m%}⣀%{\e[38;2;211;163;248m%}⠞ %6>…>%n%>> %{\e[1;38;2;240;234;246m%}%10<…<%1~%<<%{\e[0m%} %{\e[38;2;242;173;255m%}%(?.».%{\e[38;2;255;131;153m%}!) %{\e[0m%}'
  $'%{\e[48;2;51;43;58;38;2;211;163;248m%}⠤◂%{\e[38;2;242;173;255m%}◑%{\e[38;2;211;163;248m%}▷%{\e[38;2;227;202;248m%}°%{\e[49m%} %{\e[38;2;211;163;248m%}%6>…>%n%>> %{\e[1;38;2;240;234;246m%}%10<…<%1~%<<%{\e[0m%} %{\e[38;2;242;173;255m%}%(?.».%{\e[38;2;255;131;153m%}!) %{\e[0m%}'
  $'%{\e[48;2;51;43;58;38;2;211;163;248m%}⠤◂%{\e[38;2;242;173;255m%}◑%{\e[38;2;211;163;248m%}▷%{\e[38;2;227;202;248m%}°%{\e[49m%} %{\e[38;2;211;163;248m%}%6>…>%n%>> %{\e[1;38;2;240;234;246m%}%10<…<%1~%<<%{\e[0m%} %{\e[38;2;242;173;255m%}%(?.».%{\e[38;2;255;131;153m%}!) %{\e[0m%}'
  $'%{\e[38;2;159;143;190m%}⣀%{\e[38;2;211;163;248m%}⠞ %6>…>%n%>> %{\e[1;38;2;240;234;246m%}%13<…<%1~%<<%{\e[0m%} %{\e[38;2;242;173;255m%}%(?.».%{\e[38;2;255;131;153m%}!) %{\e[0m%}'
  $'%{\e[48;2;51;43;58;38;2;211;163;248m%}⠤◂%{\e[38;2;242;173;255m%}◑%{\e[38;2;211;163;248m%}▷%{\e[38;2;227;202;248m%}°%{\e[49m%} %{\e[38;2;211;163;248m%}%6>…>%n%>> %{\e[1;38;2;240;234;246m%}%13<…<%1~%<<%{\e[0m%} %{\e[38;2;242;173;255m%}%(?.».%{\e[38;2;255;131;153m%}!) %{\e[0m%}'
  $'%{\e[48;2;51;43;58;38;2;211;163;248m%}⠤◂%{\e[38;2;242;173;255m%}◑%{\e[38;2;211;163;248m%}▷%{\e[38;2;227;202;248m%}°%{\e[49m%} %{\e[38;2;211;163;248m%}%6>…>%n%>> %{\e[1;38;2;240;234;246m%}%13<…<%1~%<<%{\e[0m%} %{\e[38;2;242;173;255m%}%(?.».%{\e[38;2;255;131;153m%}!) %{\e[0m%}'
  $'%{\e[38;2;159;143;190m%}⣀%{\e[38;2;211;163;248m%}⠞ %6>…>%n%>> %{\e[1;38;2;240;234;246m%}%16<…<%1~%<<%{\e[0m%} %{\e[38;2;242;173;255m%}%(?.».%{\e[38;2;255;131;153m%}!) %{\e[0m%}'
  $'%{\e[48;2;51;43;58;38;2;211;163;248m%}⠤◂%{\e[38;2;242;173;255m%}◑%{\e[38;2;211;163;248m%}▷%{\e[38;2;227;202;248m%}°%{\e[49m%} %{\e[38;2;211;163;248m%}%6>…>%n%>> %{\e[1;38;2;240;234;246m%}%17<…<%~%<<%{\e[0m%} %{\e[38;2;242;173;255m%}%(?.».%{\e[38;2;255;131;153m%}!) %{\e[0m%}'
  $'%{\e[48;2;51;43;58;38;2;211;163;248m%}⠤◂%{\e[38;2;242;173;255m%}◑%{\e[38;2;211;163;248m%}▷%{\e[38;2;227;202;248m%}°%{\e[49m%} %{\e[38;2;211;163;248m%}%6>…>%n%>> %{\e[1;38;2;240;234;246m%}%17<…<%1~%<<%{\e[0m%} %{\e[38;2;242;173;255m%}%(?.».%{\e[38;2;255;131;153m%}!) %{\e[0m%}'
  $'%{\e[38;2;159;143;190m%}⣀%{\e[38;2;211;163;248m%}⠞ %6>…>%n%>> %{\e[1;38;2;240;234;246m%}%19<…<%1~%<<%{\e[0m%} %{\e[38;2;242;173;255m%}%(?.».%{\e[38;2;255;131;153m%}!) %{\e[0m%}'
  $'%{\e[48;2;51;43;58;38;2;211;163;248m%}⠤◂%{\e[38;2;242;173;255m%}◑%{\e[38;2;211;163;248m%}▷%{\e[38;2;227;202;248m%}°%{\e[49m%} %{\e[38;2;211;163;248m%}%6>…>%n%>> %{\e[1;38;2;240;234;246m%}%19<…<%~%<<%{\e[0m%} %{\e[38;2;242;173;255m%}%(?.».%{\e[38;2;255;131;153m%}!) %{\e[0m%}'
  $'%{\e[48;2;51;43;58;38;2;211;163;248m%}⠤◂%{\e[38;2;242;173;255m%}◑%{\e[38;2;211;163;248m%}▷%{\e[38;2;227;202;248m%}°%{\e[49m%} %{\e[38;2;211;163;248m%}%6>…>%n%>> %{\e[1;38;2;240;234;246m%}%19<…<%1~%<<%{\e[0m%} %{\e[38;2;242;173;255m%}%(?.».%{\e[38;2;255;131;153m%}!) %{\e[0m%}'
  $'%{\e[38;2;159;143;190m%}⣀%{\e[38;2;211;163;248m%}⠞ %6>…>%n%>> %{\e[1;38;2;240;234;246m%}%25<…<%1~%<<%{\e[0m%} %{\e[38;2;242;173;255m%}%(?.».%{\e[38;2;255;131;153m%}!) %{\e[0m%}'
  $'%{\e[48;2;51;43;58;38;2;211;163;248m%}⠤◂%{\e[38;2;242;173;255m%}◑%{\e[38;2;211;163;248m%}▷%{\e[38;2;227;202;248m%}°%{\e[49m%} %{\e[38;2;211;163;248m%}%8>…>%n%>> %{\e[1;38;2;240;234;246m%}%22<…<%~%<<%{\e[0m%} %{\e[38;2;242;173;255m%}%(?.».%{\e[38;2;255;131;153m%}!) %{\e[0m%}'
  $'%{\e[48;2;51;43;58;38;2;211;163;248m%}⠤◂%{\e[38;2;242;173;255m%}◑%{\e[38;2;211;163;248m%}▷%{\e[38;2;227;202;248m%}°%{\e[49m%} %{\e[38;2;211;163;248m%}%8>…>%n%>> %{\e[1;38;2;240;234;246m%}%22<…<%1~%<<%{\e[0m%} %{\e[38;2;242;173;255m%}%(?.».%{\e[38;2;255;131;153m%}!) %{\e[0m%}'
  $'%{\e[38;2;159;143;190m%}⣀%{\e[38;2;211;163;248m%}⠞ %6>…>%n%>> %{\e[1;38;2;240;234;246m%}%27<…<%1~%<<%{\e[0m%} %{\e[38;2;242;173;255m%}%(?.».%{\e[38;2;255;131;153m%}!) %{\e[0m%}'
)
typeset -ga _promptly_rights=( '' '%(?..  %F{#ff8399}exit %?%f)' '' )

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
PROMPT='${_promptly_frames[(_promptly_w=_promptly_sizes[COLUMNS>58?58:COLUMNS<1?1:COLUMNS],_promptly_w+(${(m)#${(%):-%~}}>_promptly_limits[_promptly_w])*(1+(${(m)#PWD:t}>_promptly_limits[_promptly_w])))]}'
RPROMPT='${_promptly_rights[COLUMNS>=48?2:1]}${_promptly_rights[COLUMNS>=52+_promptly_git_width?3:1]}'
PS2='%F{#9f8fbe}... %f'
# Native shell context. This code is included only when requested.
_promptly_detach() {
  emulate -L zsh
  precmd_functions=("${(@)precmd_functions:#_promptly_update}")
  unset _promptly_here _promptly_meta _promptly_file _promptly_refresh
  unset _promptly_head _promptly_git_width
  unfunction _promptly_read
  unfunction _promptly_update _promptly_detach
}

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
_promptly_update() {
  emulate -L zsh
  # An older export can share our RPROMPT expression but replaces the array.
  if [[ -z ${_promptly_active-} || ${RPROMPT-} != "${_promptly_rights[-1]-}" ]]; then
    _promptly_detach
    return 0
  fi
  # Cache a directory or a pointer file. Its type check also detects
  # removals and replacements. Recheck intermediate parents every 5s.
  if [[ $PWD != "$_promptly_here" || ( $_promptly_meta != .git && $_promptly_file != .git && -e .git ) ||
        ( -n $_promptly_meta && ! -d $_promptly_meta ) ||
        ( -n $_promptly_file && ( ! -e $_promptly_file || -d $_promptly_file ) ) ]] ||
      (( SECONDS >= _promptly_refresh )); then
    _promptly_here=$PWD _promptly_meta='' _promptly_file='' _promptly_refresh=$(( SECONDS + 5 ))
    local dir=$PWD
    local -i depth=64
    while (( depth-- >= 0 )); do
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
    _promptly_rights[3]=''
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
      _promptly_rights[3]="  %F{#d3a3f8}git %16<…<${branch//\%/%%}%<<%f"
      _promptly_git_width=22
      [[ $branch != *[^[:ascii:]]* && ${#branch} -lt 16 ]] && _promptly_git_width=$(( 6 + ${#branch} ))
    fi
  fi
  return 0
}
# Reserve the last entry to recognize our own array across prompt switches.
_promptly_rights+=("$RPROMPT")
typeset -ga precmd_functions
precmd_functions+=(_promptly_update)
_promptly_update
