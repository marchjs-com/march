`createDebugSession(options?)` **hata ayıklayıcının motorunu** üretir: bir programın çalışmasının kaydı ve o kayıt
üzerinde çalışan kontroller (devam et, adımla, geri adım), kesme noktaları, izlenen ifadeler ve konsol çıktısı. `Debugger`
paneli yalnızca bir oturumun görünümüdür; oturumu kendi kodundan da yönetebilir ya da başka bir görünüm yazabilirsin.

## Ne zaman kullanılır

- Bir `Debugger` paneli gösteriyorsan: tek bir oturum üret, hem panele hem kod düzenleyicinin oluğuna (gutter) ver; böylece
  satır numarasına tıklamak kesme noktasını açıp kapatır.
- Kendi hata ayıklama arayüzünü ya da bir programın ne yaptığını adım adım denetleyen bir test yazıyorsan.
- March IDE kabuğunu kullanıyorsan: `debuggerPlugin()` oturumu senin için üretir ve `service("debugger").session` olarak
  sunar.

## Nasıl çalışır

Bir web sayfası kendini dondurup kullanılabilir kalamaz; bu yüzden March kodunu **durdurmaz**. Kod önce
*enstrümante edilir* (TypeScript eklentisinin `instrument` işlevi her deyimin önüne tek satırlık bir çağrı yazar; satır
numaraları değişmez). Kod normal hızda çalışırken her çağrı oturuma bildirir ve oturum bir **adım** saklar: dosya ve
satır, o andaki kapsamdaki adların değerlerinin kopyası ve çağrı yığını. "Duraklatmak", oturumun kaydın bir adımını
*göstermesi* ve ileri gitmeyi bırakması demektir:

- `begin(metas)` bir çalışmayı başlatır (eski kayıt gider) ve kancaları `globalThis.__marchDebug` üzerine kurar (ad
  `global` ile değişir). `console.log/info/warn/error/debug` çağrılarını da yakalar; çıktı, ait olduğu adımla saklanır.
- Çalışma şunlarda durur: koşulu doğru olan etkin bir kesme noktası, bir `debugger;` deyimi, bir hata
  (`pauseOnExceptions()` doğruysa) ya da ilk adım (`stopOnEntry()`). `log` mesajı olan kesme noktası durdurmaz; mesajı
  çıktıya yazar (`{ifade}` parçaları o adımda hesaplanır).
- `resume`, `stepOver`, `stepInto` ve `stepOut` uygun sonraki adıma ilerler. Kayıtta henüz böyle bir adım yoksa durum
  `"running"` olur ve oturum kodun oraya gelmesini bekler; örneğin önizlemede bir tıklamadan sonra. `stepBack()` ve
  `goTo(n)` kayıtta zamanda geriye gider.
- Değerler saklanırken kopyalanır: düz veri kopyalanır (diziler 200 öğeye, nesneler 100 anahtara, 3 düzeye kadar), sinyal
  ya da computed o andaki değerini veren bir erişimciye dönüşür; fonksiyonlar, elementler ve sınıf örnekleri canlı
  başvuru olarak kalır.
- Yalnızca en yeni `maxSteps` adım saklanır; eskileri atılır.

Oturumun değişebilen her alanı bir sinyal ya da getter'dır; paneller onu JSX içinde okuyarak güncellenir.

## Seçenekler

- `evaluate(expr, scope)`: ifadelerin (izleme, koşul, logpoint) nasıl çalıştırılacağı; adımın adları `scope` içindedir.
  Varsayılan, bir `blob:` adresinden küçük bir modül kurar (`eval` yok; sayfanın CSP'si `script-src blob:` ister).
- `untrack`: kodu çalıştıran March kopyasının `untrack`'i, panelinkinden farklıysa; değer okumak hiçbir şeye abone
  etmez. Varsayılan: bu kopyanın kendi `untrack`'i.
- `maxSteps` (varsayılan `20000`): kaç adımın saklanacağı.
- `persist`: bir localStorage anahtarı. Kesme noktaları, izlenenler ve üç anahtar bunun altına kaydedilir ve geri yüklenir.
  Verilmezse bu ziyaret boyunca yaşar.
- `global` (varsayılan `"__marchDebug"`): enstrümante kodun çağırdığı genel nesne. `instrument`'ın yazdığıyla aynı olmalı.

## Dönüş değeri

Bir `DebugSession` nesnesi. Başlıca üyeler:

- Durum: `state()` (`"idle" | "running" | "paused"`), `reason()` (`"breakpoint" | "debugger" | "exception" | "step" |
  "entry" | "time"` ya da `null`), `index()`, `range()`, `current()`, `shown()`, `frame` (sinyal: seçilen yığın
  çerçevesi, `0` adımın kendisi), `output()`.
- Kontroller: `begin`, `end`, `resume`, `stepOver`, `stepInto`, `stepOut`, `stepBack`, `goTo`.
- Kesme noktaları: `breakpoints()`, `toggleBreakpoint(file, line)`, `setBreakpoint(file, line, patch?)`,
  `updateBreakpoint`, `removeBreakpoint`, `clearBreakpoints`. İzlenenler: `watches()`, `addWatch`, `updateWatch`,
  `removeWatch`, `watchValue(id)`.
- Anahtarlar (sinyal): `pauseOnExceptions`, `stopOnEntry`, `breakpointsActive`.
- Yardımcılar: `scope()` (gösterilen adımda görünen adlar), `evaluate(expr)`, `litLine(file)` (düzenleyicide
  vurgulanacak satır).

## Örnek

```tsx
import { Debugger, CodeEditor, createDebugSession } from "march/ui";

// One session for the panel and the editor. `persist` keeps breakpoints between visits.
const session = createDebugSession({ persist: "my-ide.debug", maxSteps: 5000 });
session.stopOnEntry.set(false);

function Lab(props: { instrument: (code: string) => Promise<{ metas: any[]; run: () => void }> }) {
  let $code = "let total = 0;\nfor (let i = 0; i < 3; i++) total += i;\nconsole.log(total);";
  const start = async () => {
    const r = await props.instrument($code);
    session.begin(r.metas); // starts the recording, then...
    r.run();                // ...run the instrumented code
  };
  return <div class="lab">
    <CodeEditor lineNumbers bind:value={$code}
      lineMarks={() => session.breakpoints().map((b) => ({ line: b.line, kind: "breakpoint" }))}
      activeLine={() => session.litLine("main.ts")}
      onGutter={(line) => session.toggleBreakpoint("main.ts", line)} />
    <Debugger session={session} onStart={start} />
  </div>;
}
```

## Sık yapılan hatalar

- Enstrümante **edilmemiş** kodun metalarıyla `begin` çağırmak: oturuma hiçbir şey bildirilmez, `"running"` durumunda
  sonsuza kadar kalır.
- Kodun kesme noktasında donmasını beklemek. Kod çalışmaya devam eder; sen kaydı incelersin. Eski bir adıma baktığında
  yan etkiler (ağ çağrıları, DOM değişiklikleri) çoktan olmuştur.
- Yeniden derlemeden önce `end()`'i (ya da `Debugger`'ın Durdur düğmesini) unutmak: konsol `end()` çağrılana kadar sarılı
  kalır.
- Saklanmış bir değeri değiştirip canlı programın değişmesini beklemek. Saklanan düz veri bir kopyadır; yalnızca sinyalin
  `set`'i canlı değere yazar.
