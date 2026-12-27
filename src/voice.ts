// Only use voices installed on this device. The text stays visible either way.
export function localVoice(language: string) {
  if (typeof speechSynthesis === "undefined" || typeof SpeechSynthesisUtterance === "undefined") return;
  return speechSynthesis.getVoices().find(v => v.localService &&
    v.lang.toLowerCase().split(/[-_]/)[0] === language);
}

export class DialogueVoice {
  private current?: SpeechSynthesisUtterance;

  stop() {
    if (!this.current) return;
    this.current = undefined;
    speechSynthesis.cancel();
  }

  read(text: string, language: string, level: number) {
    this.stop();
    if (!level) return false;
    const voice = localVoice(language);
    if (!voice) return false;
    const line = new SpeechSynthesisUtterance(text);
    line.lang = voice.lang;
    line.voice = voice;
    line.volume = level;
    line.rate = .96;
    line.pitch = 1.13;
    this.current = line;
    line.onend = line.onerror = () => {
      if (this.current === line) this.current = undefined;
    };
    speechSynthesis.speak(line);
    return true;
  }
}
