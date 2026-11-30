`Dialog` kipli (modal) bir penceredir: sayfanın üstünde, karartılmış bir örtünün ortasında duran bir panel. Kullanıcının
sayfaya dönmeden önce bir işi bitirmesi ya da vazgeçmesi gerektiğinde kullanılır (bir kaydı düzenlemek, üye davet
etmek, koşulları okumak). "Açık mı" bilgisini bir boolean sinyalde tutar, `open` olarak verir ve `onClose` içinde
yeniden `false` yaparsın. Kipli bir pencereyi doğru yapan her şeyi bileşen üstlenir: odağı içeri taşır, Tab'ı içeride
tutar, Escape'le ya da örtüye tıklayınca kapanır, sayfa kaydırmasını kilitler, paneli başlığıyla adlandırır ve
kapanınca odağı onu açan düğmeye geri verir.

## Ne zaman kullanılır

- Pencerede duran ve bileşen ağacının parçası olan bir form ya da karar: **Dialog** (bildirimsel).
- Bir işleyiciden açılan ve sonucunu bir değer olarak (`await`) almak istediğin tek seferlik pencere: **openDialog()**.
- Düz bir evet / hayır sorusu: **confirm()**; tek bir metin değeri: **prompt()**; denetlenen bir işlem için gerekçe:
  **askReason()**. Bunlar hazır pencerelerdir, kendin kurmana gerek yok.
- Kenardan kayarak gelen panel (süzgeçler, ayrıntılar, mobil sayfa): **Drawer** / **openDrawer()**.
- Bir düğmenin yanında açılan ve sayfayı kilitlemeyen küçük panel (süzgeç formu, sütun seçici): **Popover**.
- Kısa, akışı kesmeyen bir ileti ("Kaydedildi"): **toast()**.

## Nasıl çalışır

`Dialog` bir kez çalışır ve bir erişimci döndürür. `open` yanlışken hiçbir şey çizmez. `open` doğru olunca paneli bir
`Portal` içinde (pencere katmanında; böylece sayfanın üstünde ve `overflow: hidden` bir üst öğenin dışında) kurar;
`open` yanlış olunca panelin tamamı kaldırılır ve sahibi temizlenir: içinde oluşturulan etkiler ve dinleyiciler
silinir, pencere Escape yığınından çıkar ve odak, açıldığı anda odaklı olan öğeye döner. Çıkış animasyonu yoktur;
`Drawer`'da vardır.

- **Alt öğeler her açılışta yeniden oluşturulur.** March'ta bileşenin alt öğeleri tembeldir; Dialog onları her
  açılışta okur, bu yüzden içerikteki yerel durum (yarım yazılmış bir alan, kaydırma konumu) bir sonraki açılışta
  sıfırdan başlar. Kalması gereken değerleri pencerenin dışındaki sinyallerde tut.
- **Odak.** Panel sayfaya girince `data-autofocus` taşıyan ilk öğe odak alır; yoksa gövdedeki ilk odaklanabilir öğe,
  sonra tüm paneldeki ilk öğe (×), en son panelin kendisi.
- **Escape yığını.** Açık her pencere, çekmece ve hazır pencere ortak tek bir yığına eklenir. Escape yalnızca en
  üsttekini kapatır; içinde açık bir açılır pencere ya da menü varsa Escape'i önce o alır.
- **Örtüye tıklama.** Basış da örtüde başladıysa kapatır; böylece panelin içinde metin seçip fareyi dışarıda bırakmak
  pencereyi kapatmaz.
- `title` ve `size` canlı kalır (sinyal değişince başlık ya da genişlik sınıfı yerinde güncellenir); `modal` açılırken
  okunur.

## Prop'lar

- `open` — `boolean` ya da sinyal / erişimci. Doğruyken görünür. Zorunludur.
- `onClose` — `() => void`; pencere kapanmak istediğinde çağrılır: Escape, örtüye tıklama, × düğmesi ya da
  `closeAll()`. Dialog kendini kapatmaz: `open` sinyalini burada `false` yap.
- `title` — başlık (metin ya da düğüm); baş çubuğunda `<h2>` olarak çizilir ve pencereyi ekran okuyucular için
  adlandırır (`aria-labelledby`). Başlık yoksa baş çubuğu, dolayısıyla × da yoktur.
- `label` — görünür başlık yokken erişilebilir ad (`aria-label`). `title` ile `label`'dan birini mutlaka ver.
- `size` — genişlik: `"sm"` (26rem), `"md"` (varsayılan, 36rem), `"lg"` (56rem) ya da `"full"` (tüm ekran). 640px'e
  kadar geniş ekranlarda `full` dışındaki her boyut alt kenara yapışık bir sayfaya dönüşür.
- `footer` — alt çubuk, genellikle düğmeler; sona hizalanır, dar ekranda alt satıra geçer.
- `dismissable` — varsayılan `true`. `false`: Escape, örtü ve × bir şey yapmaz, × gizlenir; pencereyi yalnızca senin
  düğmelerin kapatır (bir istek kaydedilirken kullan). Sinyali izler: `dismissable={!$saving}`.
- `modal` — varsayılan `true`. `false`: örtü yok, kaydırma kilidi yok, odak tuzağı yok, `aria-modal` yok; arkadaki sayfa
  kullanılabilir kalır (yüzen bir denetçi paneli). En üstteki kayıt olduğu sürece Escape onu yine kapatır.
- `closeButton` — baştaki ×: `true` (varsayılan), `false` (× yok; Escape ve örtü yine kapatır) ya da × yerine çizilecek
  kendi ikonun / düğümün.
- `closeLabel` — ×'in erişilebilir adı (varsayılan "Close", çevrilir).
- `motion` — panelin girişi: `"scale"` (varsayılan), `"fade"`, `"rise"` ya da `"none"` (örtü de hemen belirir).
- `class` — panele eklenen sınıflar.
- `children` — içerik; baş ile alt çubuk arasındaki kayan gövdeye çizilir.

## Olaylar

Tek olay `onClose`'dur. Alt çubuktaki düğmelerin tıklamaları o düğmelerdeki sıradan `on:click` / `onClick`
işleyicileridir.

## Örnek

```tsx
import { Dialog, Button, Field, TextInput, toast } from "march/ui";

function InviteMember(props: { send: (email: string) => Promise<void> }) {
  let $open = false;
  let $email = "";
  let $saving = false;
  const submit = async () => {
    $saving = true;
    try {
      await props.send($email);
      $open = false;
      toast("Invitation sent", { kind: "success" });
    } finally { $saving = false; }
  };
  return <>
    <Button variant="primary" on:click={() => { $open = true; }}>Invite member</Button>
    {/* the dialog cannot be dismissed while the request runs */}
    <Dialog open={$open} onClose={() => { $open = false; }} title="Invite a member" size="sm"
      dismissable={!$saving}
      footer={<>
        <Button on:click={() => { $open = false; }} disabled={$saving}>Cancel</Button>
        <Button variant="primary" loading={$saving} on:click={submit}>Send invite</Button>
      </>}>
      <Field label="E-mail">
        {/* the first focusable element of the body gets focus when the dialog opens */}
        <TextInput bind:value={$email} />
      </Field>
    </Dialog>
  </>;
}
```

## Erişilebilirlik ve klavye

Panel `role="dialog"` ve (kipliyken) `aria-modal="true"` taşır, başlığıyla adlandırılır. Açılınca odak içeri girer,
Tab ve Shift+Tab panelin içinde döner, Escape kapatılabilir durumdaki en üst pencereyi kapatır, kapanınca odak açan
öğeye döner. Kipli pencere açıkken arkadaki sayfa kaydırılamaz. × erişilebilir adı olan gerçek bir düğmedir.

## Sık yapılan hatalar

- `onClose` vermemek: Escape ve × görünürde hiçbir şey yapmaz, çünkü `open`'ı `false` yapabilen yalnızca senin kodundur.
- `open={$open.peek()}` yazmak: bir kez okunur, pencere bir daha ne açılır ne kapanır. `$open` ver.
- İçeriğin kendi durumunun kapanınca korunacağını sanmak: her açılışta yeniden kurulur.
- Onay düğmesini hem alt öğelere hem `footer`'a koymak: eylemleri `footer`'da tut; gövde kayarken görünür kalırlar.
- Evet / hayır penceresini elle kurmak: `await confirm({ title, danger: true })` doğru rolleri, odağı (tehlikeli
  işlemde önce Vazgeç) ve klavye davranışını zaten getirir.
