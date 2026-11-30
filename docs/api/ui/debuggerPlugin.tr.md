`debuggerPlugin(options?)`, **bir `AppUI`'a eksiksiz bir hata ayıklama deneyimi** koyar: bir hata ayıklama oturumu,
`Debugger` paneli, kod düzenleyicinin olluğunda (gutter) kesme noktası işaretleri, paletteki komutlar ve F5, Shift+F5, F8,
F10, F11 ile Shift+F11 tuşları. Ana uygulamanın yapacağı tek şey kodu derleyip çalıştırmaktır.

## Ne zaman kullanılır

- `AppUI` ile bir IDE ya da oyun alanı yapıyor ve kesme noktaları, adımlama ve çalışmanın kayıtlı zaman çizelgesini
  istiyorsan.
- Parçaları (oturum, panel, olluk, tuşlar) elle bağlamak yerine tek bir anahtarla bağlamak istiyorsan. Özel bir yerleşim
  için `createDebugSession` ve `Debugger`'ı kendin kullan.

Aynı AppUI'da `typeScriptPlugin` gerekir: kodu enstrümante etmeyi (hata ayıklayıcının çağrılarını içine yazmayı) TypeScript
worker'ı yapar. Yoksa `prepare()` bunu söyleyen bir hata fırlatır.

## Nasıl çalışır

Eklentinin kimliği `march.debugger`'dır. Etkinleşince:

1. `createDebugSession(options)` ile bir **oturum** oluşturur (yani `evaluate`, `persist`, `maxSteps` gibi tüm
   `DebugSessionOptions` burada da geçerlidir) ve `"debugger"` servisini sağlar;
2. bir `"gutter"` servisi sağlar: `codeEditorPlugin` bunu betik dosyaları için okur, kesme noktası işaretlerini (kapalı,
   log, koşullu, normal) ve duraklanan satırın vurgusunu çizer, bir satır numarasına basınca kesme noktasını açıp kapatır;
3. komutları kaydeder (grup "Debug") ve tuşlarını bağlar, düzenleyicide yazarken de çalışır: Başlat F5, Durdur Shift+F5,
   Devam F8, Üstünden adım F10, İçine adım F11, Dışına adım Shift+F11 ve Geri adım (tuşsuz). Komut yalnızca anlamlıysa
   kullanılabilir (Devam ve adımlar duraklamışken);
4. `Debugger` bileşenini oturuma bağlı **panel** (id `debug`) olarak ekler;
5. `reveal` verilmişse, her yeni durakta duran dosyayı satırıyla öne getirir.

**Kodu ana uygulama çalıştırır.** Servisin `active()` değeri bir hata ayıklama çalışmasının istendiğini söyler. `start()`
onu açar ve senin `run`'ını çağırır; sen de dosyalarını derler, `prepare(files)`'dan geçirir (betik dosyalarını
enstrümante eder ve oturumu onlar için başlatır) ve dönen dosyaları çalıştırırsın. `stop()` oturumu bitirir, `active()`'i
kapatır ve hata ayıklayıcı çağrıları olmadan derleyebilmen için `run`'ı yeniden çağırır. Yalnızca `.js .jsx .ts .tsx .mjs
.mts` dosyaları değiştirilir (bildirim dosyaları atlanır). Eklenti kaldırılınca oturum biter.

## Seçenekler

Tüm `DebugSessionOptions` (`evaluate`, `untrack`, `maxSteps`, `persist`, `global`) ve:

- `run`: kodu derleyip çalıştır; `start()` ve `stop()` çağırır.
- `reveal(file, line)`: bir dosyayı bir satırda aç (bir çerçeveye, kesme noktasına ya da çıktı satırına basıldığında ve her
  yeni durakta).
- `panel`: panelin `{ id?, title?, icon? }` değeri (id `"debug"`), ya da yalnız servis için `false`.
- `view`: panelin `Debugger`'ına gidecek prop'lar (bölümler, etiketler, ikonlar, yerleşim...).
- `keys` (varsayılan `true`): `false` tuşları bağlamaz (komutlar kalır).

## Örnek

```tsx
import { AppUI, codeEditorPlugin, typeScriptPlugin, debuggerPlugin } from "march/ui";

function Ide(props: { files: Record<string, string>; execute: (files: Record<string, string>) => void }) {
  let svc: any; // the "debugger" service, picked up through the kit

  // Build and run: instrument only while a debug run is wanted.
  const run = async () => {
    const files = svc?.active() ? await svc.prepare(props.files) : props.files;
    props.execute(files);
  };

  return <AppUI panels={[]} kit={(kit) => { svc = kit.service("debugger"); }} plugins={[
    typeScriptPlugin({ worker: "/ts-worker.js", typescript: "/typescript.js", lib: "/lib/" }),
    debuggerPlugin({ run, reveal: (file, line) => console.log("show", file, line), persist: "ide.debug" }),
    codeEditorPlugin(),
  ]} />;
}
```

## Sık yapılan hatalar

- `typeScriptPlugin`'i atlamak: `prepare` "the debugger needs the TypeScript plugin" hatasını fırlatır.
- `active()` iken `prepare` olmadan `execute(props.files)` çağırmak: kod oturuma hiçbir şey bildirmez, oturum sonsuza kadar
  bekler.
- Durdurdan sonra `run` içinde yeniden derlememek: kod artık sessiz olan hata ayıklayıcı kancalarını çağırmaya devam eder;
  onlar olmadan derle.
- `view` içinde `session`, `onStart`, `onStop` ya da `onReveal` vermeye çalışmak: eklenti bunları kendisi bağlar (`view`
  bunları kabul etmez); onun yerine `run` ve `reveal` eklenti seçeneklerini ver.
