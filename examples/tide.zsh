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

typeset -ga _promptly_frames=(
  '%F{#f2adff}%(?.>.%F{#ff8399}!)%f%b%k'
  '%F{#f2adff}%(?.>.%F{#ff8399}!) %f%b%k'
  '%F{#d3a3f8}%6>…>%n%>> %F{#f0eaf6}%7<…<%~%<< %F{#f2adff}%(?.».%F{#ff8399}!) %f%b%k'
  '%F{#9f8fbe}⣀%F{#d3a3f8}⠞ %6>…>%n%>> %B%F{#f0eaf6}%10<…<%~%<<%b %F{#f2adff}%(?.».%F{#ff8399}!) %f%b%k'
  '%K{#332b3a}%F{#d3a3f8}⠤◂%F{#f2adff}◑%F{#d3a3f8}▷%F{#e3caf8}°%k %F{#d3a3f8}%6>…>%n%>> %B%F{#f0eaf6}%10<…<%~%<<%b %F{#f2adff}%(?.».%F{#ff8399}!) %f%b%k'
  '%K{#332b3a}%F{#d3a3f8}⠤◂%F{#f2adff}◑%F{#d3a3f8}▷%F{#e3caf8}°%k %F{#d3a3f8}%6>…>%n%>> %B%F{#f0eaf6}%11<…<%~%<<%b %F{#f2adff}%(?.».%F{#ff8399}!) %f%b%k'
  '%K{#332b3a}%F{#d3a3f8}⠤◂%F{#f2adff}◑%F{#d3a3f8}▷%F{#e3caf8}°%k %F{#d3a3f8}%6>…>%n%>> %B%F{#f0eaf6}%15<…<%~%<<%b %F{#f2adff}%(?.».%F{#ff8399}!) %f%b%k'
  '%K{#332b3a}%F{#d3a3f8}⠤◂%F{#f2adff}◑%F{#d3a3f8}▷%F{#e3caf8}°%k %F{#d3a3f8}%6>…>%n%>> %B%F{#f0eaf6}%19<…<%~%<<%b %F{#f2adff}%(?.».%F{#ff8399}!) %f%b%k'
  '%K{#332b3a}%F{#d3a3f8}⠤◂%F{#f2adff}◑%F{#d3a3f8}▷%F{#e3caf8}°%k %F{#d3a3f8}%8>…>%n%>> %B%F{#f0eaf6}%22<…<%~%<<%b %F{#f2adff}%(?.».%F{#ff8399}!) %f%b%k'
)
typeset -ga _promptly_rights=( '' '%(?..  %F{#ff8399}exit %?%f)' '' )

promptly_off() {
  (( ${+functions[_promptly_detach]} )) && _promptly_detach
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
RPROMPT='${_promptly_rights[COLUMNS>=48?2:1]}${_promptly_rights[COLUMNS>=52+_promptly_git_width?3:1]}'
PS2='%F{#9f8fbe}... %f'
# Native shell context. This code is included only when requested.
_promptly_detach() {
  emulate -L zsh
  precmd_functions=("${(@)precmd_functions:#_promptly_update}")
  unset _promptly_here _promptly_root _promptly_refresh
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
typeset -g _promptly_here='' _promptly_root='' _promptly_refresh=0
typeset -g _promptly_head=''
typeset -gi _promptly_git_width=0
_promptly_update() {
  emulate -L zsh
  # An older export can share our RPROMPT expression but replaces the array.
  if [[ -z ${_promptly_active-} || ${RPROMPT-} != "${_promptly_rights[-1]-}" ]]; then
    _promptly_detach
    return 0
  fi
  local REPLY
  # Share a bounded ancestor walk. Notice cd, git init here and a removed
  # checkout immediately. Recheck intermediate parents and markers every 5s.
  if [[ $PWD != "$_promptly_here" || ( $_promptly_root != "$PWD" && -e .git ) ||
        ( -n $_promptly_root && ! -e $_promptly_root/.git ) ]] || (( SECONDS >= _promptly_refresh )); then
    _promptly_here=$PWD _promptly_root='' _promptly_refresh=$(( SECONDS + 5 ))
    local dir=$PWD
    local -i depth=64
    while (( depth-- >= 0 )); do
      if [[ -e $dir/.git ]]; then _promptly_root=$dir; break; fi
      [[ $dir == / ]] && break
      dir=${dir:h}
    done
  fi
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
  # Compare the bounded raw HEAD first. A checkout can replace it in the
  # same clock tick, and the usual unchanged case needs no parsing.
  local head=''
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
