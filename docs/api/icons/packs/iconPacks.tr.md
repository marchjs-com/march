`iconPacks()`, şu anda kayıtlı ikon paketlerinin listesini döndürür; March seti başta. Paket seçici, "kullanılan ikon
kütüphaneleri" künye sayfası ya da elindeki her seti sunan ikon tarayıcısı yapmanın yoludur.

## Ne zaman kullanılır

- Kullanıcının yüklü paketlerden birini seçtiği ayar ekranı ya da düzenleyici.
- Künye / lisans listesi: her paket `name`, `license`, `version` ve `home` taşır.
- Tek bir paketi kimliğiyle bulmak için **iconPack(id)** kullan.

## Nasıl çalışır

Kayıt defterini kayıt sırasıyla yeni bir diziye kopyalar. March seti `march/icons/packs` yüklenirken kendini ilk kaydeder;
bu yüzden her zaman `[0]`'dır, senin kaydettiklerin arkasından gelir; bir kimliği yeniden kaydetmek o paketin özgün yerini
korur. Kopya döndüğü için diziyi değiştirmek kayıt defterini etkilemez. Fonksiyon reaktif değildir: anlık görüntüdür; bu
yüzden (örneğin `registerIconPack`'ten sonra) yeniden oku ya da kaydederken kendi sinyalini güncelle.

## Parametreler

Yok.

## Dönüş değeri

`IconPack[]`: her paket için `{ id, name, license, viewBox?, mode?, count?, version?, source?, home?, resolve }`.

## Örnek

```tsx
import { iconPacks, registerIconPack } from "march/icons/packs";
import lucide from "march/icons/lucide/pack";
import tabler from "march/icons/tabler/pack";

registerIconPack(lucide);
registerIconPack(tabler);

// credits for the About page
function IconCredits() {
  return (
    <ul>
      <For each={iconPacks()} key="id">
        {(p) => (
          <li>
            {p().name} {p().version} - {p().license}
            {p().count ? <small> ({p().count} icons)</small> : null}
          </li>
        )}
      </For>
    </ul>
  );
}
```

## Sık yapılan hatalar

- Sonradan paket kaydedilince listenin kendiliğinden güncellenmesini beklemek: anlık görüntüdür.
- Her pakette `count` ya da `version` olduğunu varsaymak: isteğe bağlıdır.
- Paketi kaldırmak için dönen diziyi değiştirmek: `registerIconPack`'in döndürdüğü fonksiyonu kullan.
