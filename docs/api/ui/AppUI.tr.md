`AppUI`, **IDE tarzı bir uygulamanın kabuğudur** (March IDE'nin çekirdeği). Sana bir üst çubuk, panellerin bölünüp
sekmelenebildiği, taşınabildiği ve kaydedilebildiği yerleştirilebilir bir çalışma alanı ve iki yuva (yan yuva ve durum
yuvası) verir. Kendisi hiçbir düzenleyici ya da araç çizmez: onlar **eklentilerden** (kod düzenleyici, TypeScript,
hata ayıklayıcı, AI...) ve verdiğin panellerden gelir.

## Ne zaman kullanılır

- Kullanıcının aynı anda birkaç paneli düzenlediği araçlar: dosyalar, bir düzenleyici, bir önizleme, bir konsol.
  Paneller satırlara, sütunlara ya da sekme gruplarına sürüklenir ve düzen hatırlanabilir.
- Bir düzenleyici gibi görünmesi ve davranması gereken oyun alanı ya da yönetim aracı.
- Yalnızca sabit bir bölünmüş yerleşim istiyorsan **Splitter** kullan. Üst çubuk ve eklenti sistemi olmadan yalnızca yerleştirilebilir
  çalışma alanı istiyorsan **DockLayout** kullan (AppUI onun üstüne kuruludur ve tüm prop'larını kabul eder).

## Nasıl çalışır

`AppUI` bir kez çalışır. `plugins` listesinden bir **eklenti kiti** (`createAppKit`) oluşturur, sonra şunları çizer:

1. **üst çubuk** (`bar`): isteğe bağlı `title`, kod yorumu gibi yazılan isteğe bağlı `description` (`// ...`), senin
   `tools`'un, esnek bir boşluk ve **Layout** menüsü. Menü hazır düzenleri, kayıtlı düzenleri ("Save this layout"),
   her paneli (açıksa işaretli) ve "Reset to default"u listeler. Bu, `DockLayout`'un kendi menüsüdür;
2. çalışma alanının yanındaki `side` yuvası (genellikle bir ActivityBar);
3. tüm panellerle **DockLayout** çalışma alanı: seninkiler (`panels`) ve eklentilerin eklediği paneller;
4. altındaki `status` yuvası (genellikle bir StatusBar).

`DockLayout`'un her prop'u burada da çalışır (`presets`, `preset`, `layout`, `persist`, `storage`, `api`, `onChange`,
`onClose`, `actions`, `narrow`...). `persist="my-ide"` ile düzen ve kayıtlı düzenler localStorage'da saklanır.

**Paneller** ya bir DockPanel'dir (`{ id, title, content: () => düğüm, place?... }`) ya da bir **dosya paneli**
(`{ id, title, file }`, `file = { path, text: () => string, set?(text) }`). Dosya panelini, yoluna uyan ve bir eklentinin
kaydettiği *dosya türü* çizer (`codeEditorPlugin` `.ts`, `.tsx`, `.css`, `.json`... dosyalarını kod düzenleyicide açar).
Uyan tür yoksa dosya düz metin olarak görünür; uyan bir eklenti sonradan gelirse panel yeniden çizilir. `panels` bir sinyal
ya da computed liste olabilir: yeni öğe sekmesini alır, çıkarılan ayrılır.

**Eklentiler** `AppUI` oluşturulurken bir kez okunur. Sonradan eklemek ya da kaldırmak için çalışan kiti alan `kit`
geri çağrımını kullan (`kit.add(plugin)`, `kit.remove(id)`). `AppUI` sayfadan kalkınca kit, her eklentiyi ve eklediği her
şeyi temizler.

## Prop'lar

- `panels` (zorunlu): paneller listesi (yukarıya bak). Sinyal alır.
- `plugins`: sırayla başlatılan `AppPlugin[]`; her biri `requires` ettiklerinden sonra.
- `title`: üst çubuğun başındaki metin. Boş ya da `null`: yok. Sinyal alır.
- `description`: başlığın yanında sessiz, kısa bir not; kod yorumu olarak gösterilir. `descriptionMark` (varsayılan `"//"`)
  onu başlatan işarettir; `""` hiç olmasın demektir.
- `tools`: üst çubukta, Layout menüsünden önce gelen kendi düğümlerin.
- `side`: çalışma alanının yanında, başta duran düğüm. `status`: çalışma alanının altındaki düğüm.
- `bar` (varsayılan `true`): `false` üst çubuğu kaldırır, yalnız çalışma alanı kalır; menüyü kendin
  `api.layoutMenu()` öğeleriyle aç.
- `layoutMenu` (varsayılan `true`): `false` Layout düğmesini gizler (`layoutLabel={false}` ile aynı); sinyal alır.
- `layoutLabel` (varsayılan `"Layout"`): düğmenin adı (ipucu); `false` düğme yok demek. `layoutIcon`: kendi ikonun.
- `kit`: çalışan eklenti kitiyle çağrılır.
- `class`: köke (`m-app`) eklenen sınıflar.
- Geri kalan her şey `DockLayout`'a gider (sayfasına bak).

## Örnek

```tsx
import { AppUI, codeEditorPlugin, definePlugin, Button, col, tabs } from "march/ui";

// A plugin that adds one command and one panel.
const hello = definePlugin({
  id: "my.hello",
  activate(ctx) {
    ctx.command({ id: "hello.say", title: "Say hello", run: () => console.log("hello") });
    ctx.panel({ id: "hello", title: "Hello", content: () => <p>Hi from a plugin</p> });
  },
});

function MiniIde() {
  let $text = "export const answer = 42;\n";
  const panels = [
    { id: "main", title: "main.ts", file: { path: "main.ts", text: () => $text, set: (t: string) => { $text = t; } } },
    { id: "log", title: "Console", content: () => <pre>ready</pre> },
  ];
  return <AppUI title="Mini IDE" description="edit and run" panels={panels}
    plugins={[codeEditorPlugin(), hello]}
    presets={{ default: { title: "Default", tree: () => col([.75, tabs("main")], [.25, tabs("log")]) } }}
    persist="mini-ide"
    tools={<Button size="sm" on:click={() => console.log($text)}>Run</Button>} />;
}
```

## Erişilebilirlik ve klavye

Çalışma alanı DockLayout'un etiketli bölgesidir (`label` prop'u), sekmeler gerçek sekmelerdir ve Layout menüsü bir
Menu'dür (klavyeyle kullanılır, Enter ya da Boşluk ile açılır). Üst çubuktaki ikon düğmesinin bir adı olmalı: çeviri
yaparken `layoutLabel`'ı anlamlı tut. Eklentilerin eklediği kısayollar ve komutlar, komut paletini kullanıyorsan
onda listelenir.

## Sık yapılan hatalar

- Bir panele hem `content` hem `file` vermek: bir panelde ikisinden biri olur.
- `plugins`'in reaktif olmasını beklemek: bir kez okunur; sonradan eklemek ya da kaldırmak için `kit` geri çağrımını kullan.
- Başka bir eklentiye ihtiyaç duyan eklentiyi onsuz vermek (`aiPlugin`, `vaultPlugin` ister): `requires` ettiği etkin olana
  kadar konsola uyarı yazarak sessizce bekler.
- Çubuğu gizleyip (`bar={false}`) düzeni sıfırlayacak yol bırakmamak: kendi menünden `api.layoutMenu()` çağır.
- `persist` vermemek: düzen her yenilemede sıfırlanır.
