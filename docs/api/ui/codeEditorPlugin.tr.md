`codeEditorPlugin(options?)`, bir `AppUI` içinde **kod dosyalarının March'ın `CodeEditor`'ünde açılmasını** sağlayan
eklentidir. `.ts .tsx .js .jsx .css .html .json .sh` (ve `.mts`, `.mjs`, `.htm`) için bir dosya türü kaydeder; böylece
yolu bunlardan biri olan bir `file` taşıyan panel tam bir düzenleyici gösterir: renkler, öneriler, IDE tuşları, katlama,
yeniden adlandırma, kopyalama, Ctrl+S.

## Ne zaman kullanılır

- `AppUI` ile IDE benzeri bir uygulama yapıyor ve düzenlenebilir kod panelleri istiyorsan. Eklenti yoksa dosya panelleri
  düz metin gösterir.
- `typeScriptPlugin` (hatalar, üzerine gelme, tanıma git, biçimlendirme), `marchLanguagePlugin` (March adları ve import'lar)
  ve `debuggerPlugin` (oluktaki kesme noktaları) ile birlikte kullan. Düzenleyici bunların servislerini adla arar, varsa
  kullanır; hiçbiri zorunlu değildir.
- Bir kabuğun dışında tek bir düzenleyici için doğrudan **CodeEditor** kullan.

## Nasıl çalışır

Eklentinin kimliği `march.code`'dur. Bir panel çizilirken dosya için bir `CodeEditor` kurar ve servisleri bağlar:

- **Öneriler.** Önce `"language"` servisi (marchLanguagePlugin) yanıt verir. Onun sahip olmadığı yerlerde (noktadan sonra,
  düz kodda) `typescript` servisinin önerileri (tüm JS / TS / DOM API'si) eklenir; TypeScript eklentisi yoksa senin
  `complete` seçeneğin kullanılır. Betikler için March kalıpları (`comp`, `sig`, `eff`...) sunulur. Satırların kaynak
  çipleri vardır (dosya, March, TS, JS, Tümü) ve seçilen çip localStorage'da hatırlanır.
- **Sorunlar.** TypeScript'in hataları ve uyarıları altı çizilerek gösterilir (kırmızı, amber) ve kodun altında ilkinin
  satırı ve metniyle sayılır.
- **Üzerine gelme, F12 (tanıma git), F2 (yeniden adlandır), Shift+Alt+F (biçimlendir), Shift+F12 (başvurular), Ctrl+.
  (düzeltmeler), imza yardımı, satır içi ipuçları:** TypeScript servisi etkinse hepsi ondan gelir.
- **Olluk (gutter).** Satır numaraları (varsayılan açık). `debuggerPlugin` etkinse betik dosyalarında kesme noktası
  işaretleri ve duraklanan satırın vurgusu da olur; bir numaraya tıklamak kesme noktasını açıp kapatır.
- **Kaydetme.** Ctrl+S `save(file)`'ı çağırır; yoksa kısa bir "Saved" bildirimi gösterilir. `formatOnSave` ve/veya
  `organizeOnSave` ile dosya önce biçimlendirilir / import'ları sıralanır; bu tek bir değişikliktir ve Ctrl+Z geri alır.
- Yazdıkların `file.set(text)`'e gider; dosyanın `set`'i yoksa düzenleyici salt okunurdur. Geri alma geçmişi (500 adım)
  tarayıcı oturumunda dosya başına tutulur; yazı boyutu (Ctrl + = / - / 0) tüm kod dosyalarında ortaktır ve hatırlanır.

## Seçenekler

- `complete(path, ctx)`: dil servisi yokken öneriler.
- `save(file)`: Ctrl+S işleyicisi.
- `match`: açacağı yollar için RegExp (varsayılan: yukarıdaki uzantılar).
- `problems(path, list, text)`: bir dosyanın sorunları değişince çağrılır; sorun yoksa ya da düzenleyici kapanmışsa `list`
  boştur. Uygulamanın Sorunlar paneli bununla beslenir.
- `openProblems(path)`: kodun altındaki sorun sayısını düğmeye çevirir.
- `goTo(path)`: reaktif; imleci oraya koymak için `{ from, to? }` döndür (her seferinde yeni nesne); örneğin listeden
  seçilen bir sorun.
- `formatOnSave`, `organizeOnSave` (ikisi de varsayılan `false`).
- `snippets`: yazarken sunulan kalıplar (varsayılan: `MARCH_SNIPPETS`; `[]`: hiç).
- `inlays` (varsayılan açık): `false` satır içi ipuçlarını kapatır.
- `lineNumbers` (varsayılan `true`): `false` gizler (hata ayıklayıcının olluğu yine de gösterir).

## Örnek

```tsx
import { AppUI, codeEditorPlugin, typeScriptPlugin, marchLanguagePlugin } from "march/ui";
import { toast } from "march/ui";

function Ide() {
  let $files = { "main.tsx": "export const x = 1;\n" } as Record<string, string>;
  const panel = (path: string) => ({
    id: path, title: path,
    file: { path, text: () => $files[path] ?? "", set: (t: string) => { $files = { ...$files, [path]: t }; } },
  });
  return <AppUI panels={[panel("main.tsx")]} persist="ide" plugins={[
    typeScriptPlugin({ worker: "/ts-worker.js", typescript: "/typescript.js", lib: "/lib/" }),
    marchLanguagePlugin({ catalog: () => fetch("/api/index.json").then((r) => r.json()) }),
    codeEditorPlugin({
      formatOnSave: true,
      save: (file) => { toast(`Saved ${file.path}`); },
      problems: (path, list) => console.log(path, list.length, "problems"),
    }),
  ]} />;
}
```

## Sık yapılan hatalar

- `typeScriptPlugin` olmadan TypeScript özelliklerini beklemek: hataları, üzerine gelmeyi ve tanıma gitmeyi o ekler;
  düzenleyici tek başına renklendirme ve temel düzenleme verir.
- `file` yerine `content` taşıyan bir panel vermek: dosya türleri yalnızca dosya panellerini çizer.
- `save` verip yine bildirim beklemek: `save`, varsayılan "Saved" notunun yerini alır.
- Kodun altındaki sorun sayısının sabit metin olduğunu sanmak: sayfa diline uyar (İngilizcede "2 errors, 1 warning",
  Türkçede "2 hata, 1 uyarı"); "Dosya" kaynak çipi de öyle.
