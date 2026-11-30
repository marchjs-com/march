`toast(message, options)` ekranın bir köşesinde, kullanıcının işini kesmeyen kısa bir ileti gösterir: "Kaydedildi",
"Bağlantı kopyalandı", "Yükleme başarısız". Birkaç saniye sonra kendiliğinden kaybolur, tek bir eylem düğmesi
taşıyabilir (Geri Al, Yeniden dene, Göster) ve ekran okuyucular onu sesli okur. Her yerden çağırırsın: bir tıklama
işleyicisi, bir async işlev ya da bir depo; önce bir bileşen yerleştirmen gerekmez: uygulamada yığın yoksa ilk bildirim
bir bildirim yığınını kendiliğinden yerleştirir.

## Ne zaman kullanılır

- Olmuş ve yanıt gerektirmeyen bir şey hakkında geri bildirim: **toast()**.
- Geri alınabilen bir işlem: önce **confirm()** sormak yerine işi hemen yap ve bildirimde
  `action: { label: "Geri al", run }` sun.
- Kullanıcının üzerine bir şey yapması gereken ya da sayfada kalması gereken ileti (form hatası, süresi dolmuş paket):
  bildirim değil, sayfada bir **Alert**.
- Akışı durduran bir soru: **confirm()** ya da **Dialog**.

## Nasıl çalışır

Bildirimler modül düzeyinde tek bir reaktif listede durur. `toast()` bir öğe ekler (en yeni beşini tutar),
zamanlayıcısını başlatır ve sayısal bir id döndürür. Her `<ToastHost>` bu listeyi anahtarlı bir `<For>` ile çizer;
böylece her bildirim görünen her yığında belirir; kendi yerleştirdiğin bir yığın otomatik olanın yerini alır, o zaman
otomatik olan hiçbir şey çizmez. Bir bildirim, yükseltilmiş bir `Alert`'tir: türün ikonu ve rengi, iletin, isteğe bağlı
eylem düğmesi ve bir × düğmesi.

İşaretçi yığının üzerindeyken ya da odak içindeyken zamanlayıcılar durur; böylece okuyan ya da Tab ile eyleme giden
kullanıcı bildirimi kaçırmaz (WCAG 2.2.1); sonra kalan süreyle devam ederler. Eyleme basmak önce bildirimi kaldırır,
sonra `run()`'ı çalıştırır; hata fırlatır ya da reddedilirse bir `danger` bildirimi hatanın iletisini, yoksa
`action.error`'ı, o da yoksa "Something went wrong." gösterir.

## Parametreler

- `message` — metin, düğüm ya da erişimci (metin o zaman canlı kalır).
- `options`:
  - `kind` — `"info"` (varsayılan), `"success"`, `"warn"`, `"danger"`: ikon ve renk. Tehlike bildirimi ayrıca hemen
    duyurulur (`role="alert"`).
  - `action` — `{ label, run, error? }`: bildirimde tek bir düğme.
  - `timeout` — gitmeden önceki milisaniye; `0` kapatılana kadar tutar. Varsayılan 4000; tepki için zaman olsun diye
    eylemliyse ya da `danger` ise 8000.
  - `icon` — türün ikonu (varsayılan), kendi ikonun (ikon nesnesi, emoji gibi kısa bir metin, düğüm) ya da hiç ikon
    olmaması için `false`. `color` — ikon için türün rengi yerine bir tema renk belirteci.
  - `closable` — × düğmesi (varsayılan `true`). Onsuz bir süre ya da eylem ver, ya da kendin kaldır. `closeLabel` —
    onun erişilebilir adı (varsayılan "Dismiss").
  - `motion` — giriş: `"spring"` (varsayılan), `"fade"`, `"none"`. `class` — bildirime ek sınıf.

## Dönüş değeri

Bildirimin id'si (`number`). İşlevin ayrıca üyeleri vardır:

- `toast.dismiss(id)` — tek bir bildirimi kaldırır (ör. yükleme bitince "Yükleniyor…" bildirimi).
- `toast.clear()` — tüm bildirimleri kaldırır.
- `toast.list()` — şu anki bildirimler, reaktif (JSX'te ya da bir etkide okumak onu izler).

## Örnek

```tsx
import { toast, Button } from "march/ui";

function ArchiveButton(props: { archive: () => Promise<void>; restore: () => Promise<void> }) {
  const onArchive = async () => {
    // a toast with no timeout while the request runs
    const busy = toast("Archiving…", { timeout: 0, closable: false });
    try {
      await props.archive();
      toast("Conversation archived", {
        kind: "success",
        // if restore() fails, a danger toast shows its error message
        action: { label: "Undo", run: props.restore },
      });
    } catch (e) {
      toast("Could not archive the conversation", { kind: "danger" });
    } finally {
      toast.dismiss(busy);
    }
  };
  return <Button on:click={onArchive}>Archive</Button>;
}
```

## Erişilebilirlik ve klavye

Yığın tek bir nazik (polite) canlı bölgedir; her yeni bildirim bir kez okunur; tehlike bildirimleri `role="alert"`'tir
ve araya girer. Bildirim hiçbir zaman odak almaz. Eylem ve × düğmelerine Tab ile ulaşılır, odak oradayken
zamanlayıcılar bekler.

## Sık yapılan hatalar

- Önemli bir bilginin tek kopyasını bildirime koymak: kaybolur. Eylem gerektiren hataları sayfada tut.
- `timeout: 0`, `closable: false` ve eylemsiz bir bildirim: yalnızca `toast.dismiss(id)` ile kaldırılabilir.
- Her tuş vuruşunda ya da her liste öğesi için bildirim göstermek: en çok beş kalır, eskiler dışarı itilir.
