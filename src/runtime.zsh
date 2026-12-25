# Promptly / standalone generative zsh prompt
# Recipe: @@RECIPE@@
# Precompiled text; zsh pads the gaps on resize. Undo with promptly_off.
[[ -n ${ZSH_VERSION-} ]] || { printf '%s\n' 'Promptly requires zsh.' >&2; return 1; }

@@PREFLIGHT@@# Retire the renderer when replacing a prompt exported by Promptly < 0.6.
(( ${+functions[_promptly_build]} )) && promptly_off
@@DETACH@@if (( ! ${+_promptly_active} )); then
  typeset -ga _promptly_saved=( "@@LEFT_BEFORE@@" "@@RIGHT_BEFORE@@" "@@PS2_BEFORE@@"
    "$options[promptpercent]" "$options[promptsubst]" "$options[promptbang]" "$options[multibyte]" )
fi
typeset -g _promptly_active=1
unset _promptly_rows
unset -m '_promptly_text<->'@@EMPTY_OK@@
@@TEXTS@@
@@ROWS@@typeset -ga _promptly_frames=(
  @@FRAMES@@
)
typeset -ga _promptly_rights=( '' @@RIGHT@@ )

promptly_off() {
@@CLEANUP@@  PROMPT=$_promptly_saved[1] RPROMPT=$_promptly_saved[2] PS2=$_promptly_saved[3]
  [[ $_promptly_saved[4] == on ]] && setopt promptpercent || unsetopt promptpercent
  [[ $_promptly_saved[5] == on ]] && setopt promptsubst || unsetopt promptsubst
  [[ $_promptly_saved[6] == on ]] && setopt promptbang || unsetopt promptbang
  [[ $_promptly_saved[7] == on ]] && setopt multibyte || unsetopt multibyte
  unset _promptly_active _promptly_saved _promptly_frames _promptly_rows _promptly_rights _promptly_w@@PATH_CLEANUP@@
  unset -m '_promptly_text<->'@@EMPTY_OK@@
  unfunction promptly_off
  return 0
}

setopt promptpercent promptsubst multibyte
unsetopt promptbang
PROMPT=@@PROMPT@@
RPROMPT=@@RIGHT_PROMPT@@
PS2=@@PS2@@@@CONTEXT@@
