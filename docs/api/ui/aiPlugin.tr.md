`aiPlugin(options?)`, bir **`AppUI`'a yapay zekâ asistanı** ekler: kişinin açık dosyası hakkında sohbet edilen bir "AI"
paneli, dört komut (açıkla, düzelt, test yaz, seçimi sor) ve diğer eklentilerin çağırabileceği bir `"ai"` servisi.
Kişinin **kendi API anahtarını** kullanır; anahtarı `vaultPlugin` tutar. İstekler tarayıcıdan AI sağlayıcısına gider ve
ücret sana değil, kişinin kendi hesabına yazılır.

## Ne zaman kullanılır

- IDE'n ya da oyun alanın, insanların düzenledikleri kodu anlamalarına, düzeltmelerine ve test etmelerine yardım etmeli.
- Kendi sunucun olmadan "kendi anahtarını getir" istiyorsan. Sunucu tarafında AI gerekiyorsa kendi API'ni çağır.

`vaultPlugin` gerekir (`requires: ["march.vault"]`): kasa eklentisi yoksa bu eklenti bekler ve hiç başlamaz.

## Nasıl çalışır

Eklentinin kimliği `march.ai`'dır. `"ai"` servisini (`AiService`) sağlar, paneli ekler (id `ai`; ilk gösterildiğinde ayrı bir
parça olarak yüklenir) ve komutları "AI" grubunda kaydeder:

- **AI: explain the file**: "Explain what this code does, briefly, step by step." gönderir.
- **AI: fix the file**: düzeltilmiş dosyanın tamamını tek kod bloğunda, ardından kısa bir değişiklik listesi ister.
- **AI: write tests**: tek kod bloğunda bir `march/testing` test dosyası ister.
- **AI: ask about the selection**: yalnızca `context().selection` boş değilken kullanılabilir.

Her komut paneli (senin `open` geri çağrımınla) açar ve metni gönderir. Sohbet, düzenleyicinin durumunu `context()` ile
**mesajın gönderildiği anda** okur: açık dosya, kodu, seçim, sorunlar ve son çalıştırma hatası (`AiContext`). Yanıttaki bir
kod bloğunda, senin `apply(file, code)`'unu çağıran bir **Apply** (Uygula) düğmesi çıkar. Her sağlayıcıya ilk gönderimde,
tarayıcıdan neyin çıkacağı (mesajın ve açık dosya) gösterilir ve onay istenir. Kasanın açık olması gerekir; değilse panel
kişiye yol gösterir.

Servis (`ctx.service("ai")`) başka eklentilerin aynı anahtarı kullanmasını sağlar:

- `chat(request)`: varsayılan sağlayıcı ve modele (ya da verdiğin `provider` / `model`'e) istek gönderir; sonuçla çözülür,
  kayıtlı anahtar yoksa "Add a key" hatasıyla reddeder.
- `ask(text, label?)`: AI panelini açar ve oraya bir mesaj gönderir.
- `current()`: bir isteğin şimdi neyi kullanacağı, `{ id, name, model }`, ya da `"locked"` ya da `"none"`.
- `openKeys()`: AI anahtarları panelini açar.

## Seçenekler

- `context`: `() => AiContext`, düzenleyicinin durumu `{ file?, code?, selection?, problems?, error? }`.
- `apply(file, code)`: bir kod bloğunu dosyaya koyar (Uygula düğmesi).
- `open(id)`: dock'unda bir paneli kimliğiyle gösterir: komutlar AI paneli için, "Add a key" anahtarlar paneli için kullanır.
- `system`: modelin ilk aldığı yönergeler; metin ya da metin (ya da promise) döndüren bir fonksiyon: ilk gönderimde bir kez
  yüklenir. Çatıyı ve kurallarını buraya yaz.
- `reference(text, context)`: eşzamansız; yalnızca o mesajla gönderilen başvuru metnini (mesajdaki adların belgeleri)
  döndürür.
- `panel`: AI panelinin `{ id?, title?, place? }` değeri (id `"ai"`).
- `keysPanel`: anahtarlar panelinin id'si (varsayılan `"ai-keys"`).

## Örnek

```tsx
import { AppUI, vaultPlugin, aiPlugin, codeEditorPlugin } from "march/ui";

function Ide(props: { openPanel: (id: string) => void; writeFile: (path: string, text: string) => void }) {
  let $file = "main.tsx";
  let $code = "export const total = (a: number[]) => a.reduce((x, y) => x + y);";
  let $selection = "";
  return <AppUI panels={[]} plugins={[
    vaultPlugin(),
    aiPlugin({
      // Read when a message is sent, so it is always the editor's current state.
      context: () => ({ file: $file, code: $code, selection: $selection }),
      apply: (file, code) => props.writeFile(file, code),
      open: (id) => props.openPanel(id),
      system: "You help with March (signal-based TypeScript UI). Reply with short code blocks.",
      panel: { title: "Assistant" },
    }),
    codeEditorPlugin(),
  ]} />;
}
```

## Sık yapılan hatalar

- `context` vermemek: model yalnızca mesajı görür, dosyayı görmez.
- `open` vermemek: komutlar mesajı gönderir ama panel öne getirilmez. Dock'unun açma işlevini ver.
- `apply` vermemek: Uygula düğmesinin yapacağı bir şey olmaz.
- Anahtar ya da açık kasa olmadan AI beklemek: `chat` "Add a key" hatası fırlatır, `current()` `"none"` ya da `"locked"` der.
- Gizli bilgi göndermek: açık dosya tarayıcıdan sağlayıcıya gider; kişilere söyle (panel zaten söylüyor).
