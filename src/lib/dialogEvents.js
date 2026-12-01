// React propagates dialog close events to ancestor dialogs.
export function handleDialogClose(event, onClose) {
  if (event.target !== event.currentTarget) return
  event.stopPropagation()
  onClose?.()
}
