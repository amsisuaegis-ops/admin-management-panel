export function resolveTemplatePathTitle(currentTitle: string, manuallyEdited: boolean, templateName: string): string {
  return manuallyEdited ? currentTitle : templateName;
}
