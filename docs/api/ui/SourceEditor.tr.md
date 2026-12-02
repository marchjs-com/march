`SourceEditor` tam bir kod düzenleyicidir: March kod motoru (sözdizimi ağaçları, katlama, parçacıklı tamamlama, renk,
tarih ve birim için değer editörleri, bul ve değiştir, mini harita, yapışkan başlıklar, çoklu imleç ve kutu seçimi, Vim
ve Emacs tuşları, dil sunucusu istemcisi) tek bir March bileşeni olarak. Renklerini March temasından alır; koyu kipi,
vurgu rengini, azaltılmış hareketi ve sayfanın dilini izler; motoru, düzenleyici ilk kez görünür olduğunda kendi parçası
olarak yükler.

```tsx
import { SourceEditor } from "march/ui";

let $code = "export const answer = 42;\n";
<SourceEditor bind:value={$code} language="typescript" height="24rem"
  options={{ minimap: false, lineNumbers: "relative" }} onSave={(text) => save(text)} />
```

## Ne zaman kullanılır

- Gerçekten düzenlenen kaynak dosyalar (IDE paneli, yapılandırma dosyası, deneme alanı, sorgu konsolu): **SourceEditor**.
- Bir formda kendi öneri listesi ve alt satırı olan tek kısa parça: **CodeEditor** (küçük, ek parça yok).
- Kimsenin düzenlemediği kodu göstermek: **CodeView**.
- Metin değil bir JSON değeri: **JsonEditor**.

## Nasıl çalışır

- Bileşen bir EditorFrame (kenar, odak halkası) çizer; motor gelene dek aynı yükseklikte bir Skeleton durur, sayfa
  zıplamaz. Motor (gzip ile yaklaşık 220 KB) sayfa başına bir kez, ilk düzenleyici görünür olunca indirilir (`eager`
  hemen indirir; `preloadSourceEditor()` daha erken, örneğin üzerine gelince başlatır).
- `value` / `bind:value` / `onChange` metni tutar. Düzenleyicideki değişiklik değeri yazar; dışarıdan verilen değer
  metnin yerine geçer.
- `language`, `readonly` / `disabled`, etiket ve sayfanın dili motora geçer ve değiştikçe izlenir. Motorun diğer bütün
  seçenekleri `options` içindedir: değeri değişen anahtar çalışan düzenleyiciye `setOption` ile gönderilir, hiçbir şey
  yeniden kurulmaz.
- Renkler: stil dosyası motorun her değişkenine (`--ce-bg`, `--ce-keyword`, …) bir March token'ı verir; tema, koyu kip
  ya da `m:color` değişince düzenleyici betiksiz değişir. `theme` motor değişkenlerini düzenleyicinin kendisine yazar ve
  temayı geçersiz kılar. Sayfanın `--m-*` token'ları CSS'te `var(--` sonrasında öneri olarak gelir.
- Hareket: motorun animasyonları `full`; `motion="subtle"` yumuşatır, `motion={false}` (ya da kullanıcının azaltılmış
  hareket ayarı) kapatır.
- `onReady(editor)` motorun kendisini verir: komutlar, katlamalar, tanılar, `connectLsp`, `open(source)`, olaylar.

## Özellikler

- `value`, `bind:value`, `onChange` - metin (varsayılan `""`).
- `language` - `javascript` (varsayılan), `typescript`, `json`, `css`, `html`, `markdown`, `python`, `text`…
- `height` - bir CSS uzunluğu (varsayılan `"20rem"`).
- `options` - motorun diğer seçenekleri (`SourceEditorOptions`), canlı.
- `theme` - temanın renklerinin üstüne `{ "--ce-…": renk }`.
- `motion` - `"full"` (varsayılan), `"subtle"`, `"none"` / `false`.
- `label` - erişilebilir ad (varsayılan "Kod düzenleyici").
- `onSave(text)` - Ctrl+S (⌘S); `options.autosave` (ms) verilirse yazmaya o kadar ara verilince de (varsayılan kapalı).
- `onReady(editor)` - çalışan motorla bir kez.
- `eager` - motoru hemen yükler.
- `readonly`, `disabled`, `onFocus`, `onBlur`, `class`.

## CodeEditor'dan geçiş

SourceEditor, CodeEditor'ın özelliklerini alır; `<CodeEditor lang="tsx" …>` yerine `<SourceEditor language="tsx" …>` yazılır:

- Dil işlevleri (`complete`, `describe`, `signature`, `hover`, `definition`, `rename`, `format`, `fixes`,
  `references`, `inlays`) sayfanın içindeki küçük bir dil sunucusuyla yanıtlanır; motor onları kendi arayüzüyle çizer:
  öneri listesi, imza yardımı, üzerine gelince kartlar, F12, F2 yeniden adlandırma kutusu, Ctrl+. ampulü, Shift+F12 listesi.
- `marks` (flash, error, warning), `goTo`, `keys`, `multiline`, `suggest="ghost"` ve `listOn` aynı çalışır.
- Alt satır (`message`, `status`, `onMessage`, `hint`, kopyala, Biçimlendir ve kısayollar düğmeleri, `sources` çipleri)
  `message`, `hint` ya da `sources` verilince görünür.
- Hata ayıklayıcının oluğu: `lineMarks` (breakpoint, conditional, log), `activeLine` ve `onGutter` (tık ya da F9).
- Görünüş özellikleri (`lineNumbers`, `tabSize`, `fontSize`, `bracketColors`, `folding`…) `options` içine gider.

```tsx
<SourceEditor bind:value={$code} language="tsx" complete={jsxCompleter({ tag: "Button", props })}
  marks={$problems} message={$note} status={$bad ? "error" : "ok"} lineMarks={$breakpoints} onGutter={toggle} />
```

## Sık yapılan hatalar

- Düzenleyiciye yer vermemek: `height` kadar yer kaplar; esnek bir yerleşimde üst öğeye yükseklik verin ya da
  `height="100%"` geçin.
- `value` ya da `language`'ı `options` içine koymak yok sayılır: özellikleri kullanın.
- Node testlerinde çalışmasını beklemek: motor gerçek yerleşimi ölçer; kendi mantığınızı test edin, düzenleyiciyi
  tarayıcıda deneyin.
