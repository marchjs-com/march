`prompt()` küçük bir kipli pencerede kullanıcıdan tek bir metin değeri ister (yeni ad, bağlantı, kısa not) ve yazılan
metinle, vazgeçilirse `null` ile çözülür. Tarayıcının `window.prompt`'unun yerini alır: etiketli bir alanı, alanın
altında hata iletisiyle isteğe bağlı doğrulaması ve çok satırlı kipi olan, temalı ve çevrilmiş bir penceredir.

## Ne zaman kullanılır

- Bir işlemin tam o anda ihtiyaç duyduğu tek metin değeri (Yeniden adlandır, Bağlantı ekle, Farklı kaydet):
  **prompt()**.
- Yalnızca evet / hayır: **confirm()**. Denetlenen bir işlem için en az uzunluklu ve isteğe bağlı amaç listeli
  gerekçe: **askReason()**.
- Birden çok alan ya da metin olmayan bir değer (tarih, seçim): **openDialog()** ya da **Dialog** içinde form kur.
- Kullanıcının sayfada yerinde düzenlediği değer (başlıktaki bir ad): pencere değil, satır içi alan.

## Nasıl çalışır

`prompt`, `openDialog` üstüne kuruludur (`sm` boyutu). Gövdede isteğe bağlı `message`, ardından bir `TextInput`
(`multiline` ise `Textarea`) taşıyan bir `Field` vardır ve ilk odağı alan alır. Tamam'a ya da tek satırlı alanda
Enter'a (çok satırlıda Ctrl+Enter / Cmd+Enter) basınca `validate(value)` çalışır: bir ileti döndürürse ileti alanın
altında görünür ve pencere açık kalır; döndürmezse söz değerle çözülür. Yazmak hatayı temizler. Vazgeç, Escape, örtü ve
× `null` ile çözer. Değer yazıldığı gibi döner: baştaki ve sondaki boşluklar kırpılmaz.

## Parametreler

Hepsi isteğe bağlı, tek nesnede:

- `title` — başlık (varsayılan "Enter a value", çevrilir).
- `message` — alanın üstünde bir paragraf.
- `label` — alanın etiketi. Ver; yoksa alanın tek bağlamı pencere başlığı olur.
- `value` — başlangıç metni (varsayılan `""`); yeniden adlandırmada şimdiki adı ver.
- `placeholder` — girdinin yer tutucusu.
- `validate(value)` — bir hata iletisi (`string`) ya da değer geçerliyse `null` / `undefined` döndürür.
- `multiline` — `true`: 3 satırlık metin alanı; Enter yeni satır ekler, Ctrl+Enter / Cmd+Enter gönderir. Varsayılan
  `false`.
- `ok` / `cancel` — düğme etiketleri (varsayılan "OK" / "Cancel").
- `dialog` — pencerenin görünümü: `size`, `class`, `target`, `closeButton`, `closeLabel`, `motion`.

## Dönüş değeri

`Promise<string | null>`: onaylanınca metin, vazgeçilince `null`. `validate`'in reddetmediği sürece boş metin de
geçerli bir yanıttır.

## Örnek

```tsx
import { prompt, Button } from "march/ui";

function RenameBoard(props: { name: string; rename: (name: string) => void; taken: (name: string) => boolean }) {
  const onRename = async () => {
    const name = await prompt({
      title: "Rename board",
      label: "Board name",
      value: props.name,
      ok: "Rename",
      // runs on OK / Enter; a returned string is shown under the field
      validate: (v) => !v.trim() ? "Give the board a name." : props.taken(v.trim()) ? "That name is taken." : null,
    });
    if (name != null) props.rename(name.trim());
  };
  return <Button variant="ghost" on:click={onRename}>Rename</Button>;
}
```

## Erişilebilirlik ve klavye

Alan `label` ile adlandırılır, hatası `Field` tarafından alana bağlanır; ekran okuyucu ikisini de okur. Odak alanda
başlar; Tab Vazgeç ve Tamam'a ulaşır; Escape vazgeçer; odak açan öğeye döner.

## Sık yapılan hatalar

- `if (!name)` diye bakmak: boş metin de `null` da bu sınamadan geçemez. "Vazgeçildi" ile "boş"u ayırmak için
  `name != null` kullan.
- Değerin kırpılmış geleceğini sanmak: kendin kırp (`validate` içinde de).
- Pencere kapandıktan sonra doğrulayıp yeniden açmak: iletiyi `validate`'ten döndür, kullanıcı yerinde düzeltsin.
