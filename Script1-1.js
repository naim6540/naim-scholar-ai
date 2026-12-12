const chatBox = document.getElementById("chatBox");
const userInput = document.getElementById("userInput");
const typingIndicator = document.getElementById("typingIndicator");
const sendBtn = document.getElementById("sendBtn");

const API_BASE = "https://api.openalex.org/works";
const SCHOLAR_BASE = "https://scholar.google.com/scholar?q=";

let akademikHafiza = {};
try {
    akademikHafiza = JSON.parse(localStorage.getItem("naimAkademikHafiza")) || {};
} catch (e) {
    akademikHafiza = {};
}

const varsayilanBilgiler = {
    "merhaba": "Merhaba! Ben Naim. Bugün hangi konuda literatür taraması veya çalışma yapıyoruz?",
    "selam": "Selam! Ben Naim, akademik araştırmalarında sana yardımcı olmaya hazırım.",
    "nasılsın": "Teşekkürler, her zaman araştırmaya hazırım! Hangi konuyu inceleyelim?",
    "kimsin": "Ben Naim! Senin için makale tarayan, kaynakça oluşturan ve ders notlarını hafızasında tutan akademik yapay zeka asistanınım.",
    "apa formatı": "<b>APA 7 Kaynakça Formatı:</b><br>Yazar Soyadı, A. A. (Yıl). Makale başlığı. <i>Dergi Adı</i>, Cilt(Sayı), Sayfa aralığı. DOI bağlantısı",
    "tez nasıl yazılır": "<b>Etkili Tez Yazım Adımları:</b><br>1. Daraltılmış ve özgün bir araştırma sorusu belirle.<br>2. Sistematik literatür taraması yap.<br>3. Yöntem (Metodoloji) bölümünü netleştir.<br>4. Bulguları tablolarla destekle ve tartışma bölümünde literatürle kıyasla.",
    "hipotez": "<b>Hipotez:</b> Bilimsel bir araştırmada doğruluğu test edilmek üzere öne sürülen, değişkenler arasındaki ilişkiyi tahmin eden önermedir."
};

akademikHafiza = Object.assign({}, varsayilanBilgiler, akademikHafiza);

function mesajEkle(htmlMetin, sinif) {
    const div = document.createElement("div");
    div.className = "message " + sinif;
    div.innerHTML = htmlMetin;
    chatBox.appendChild(div);
    chatBox.scrollTop = chatBox.scrollHeight;
}

function metniGuvendeGoster(metin) {
    return String(metin)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

async function mesajGonder() {
    const hamMesaj = userInput.value.trim();
    if (!hamMesaj) return;

    mesajEkle(metniGuvendeGoster(hamMesaj), "user-msg");
    userInput.value = "";
    typingIndicator.style.display = "block";

    try {
        const cevap = await akademikYanitUret(hamMesaj);
        mesajEkle(cevap, "bot-msg");
    } catch (error) {
        mesajEkle("Yanıt oluşturulurken bir hata oluştu. Lütfen tekrar deneyin.", "bot-msg");
        console.error("Yanıt oluşturma hatası:", error);
    } finally {
        typingIndicator.style.display = "none";
    }
}

async function makaleAraGetir(konu) {
    const guvenliKonu = metniGuvendeGoster(konu);
    const scholarLink = SCHOLAR_BASE + encodeURIComponent(konu);
    try {
        const apiUrl = API_BASE + "?search=" + encodeURIComponent(konu) + "&per-page=4";
        const response = await fetch(apiUrl);
        if (!response.ok) throw new Error("API hatasi");
        const data = await response.json();

        if (!data.results || data.results.length === 0) {
            return '<b>"' + guvenliKonu + '"</b> konusunda açık erişimli sonuç bulunamadı. <a href="' + scholarLink + '" target="_blank" rel="noopener noreferrer" style="color:#7aa2f7;">Google Akademik üzerinde ara</a>';
        }

        let sonucHTML = '📚 <b>"' + guvenliKonu + '"</b> için bulduğum akademik çalışmalar:<br>';

        data.results.forEach(function (makale, index) {
            const baslik = makale.title || "Başlıksız Çalışma";
            const yil = makale.publication_year || "Tarihsiz";
            const atif = makale.cited_by_count || 0;
            let yazarlar = "Bilinmeyen Yazar";
            if (makale.authorships && makale.authorships.length > 0) {
                yazarlar = makale.authorships.slice(0, 2).map(function (a) { return a.author.display_name || "Bilinmeyen Yazar"; }).join(", ");
            }
            const rawLink = makale.doi || (makale.primary_location && makale.primary_location.landing_page_url) || makale.id || scholarLink;
            let link = scholarLink;
            try {
                const parsedLink = new URL(rawLink);
                if (parsedLink.protocol === "http:" || parsedLink.protocol === "https:") link = parsedLink.href;
            } catch (error) {
                console.warn("Geçersiz makale bağlantısı:", rawLink);
            }
            const guvenliBaslik = metniGuvendeGoster(baslik);
            const guvenliYazarlar = metniGuvendeGoster(yazarlar);
            const apaAtif = yazarlar + " (" + yil + "). " + baslik + ". " + link;

            sonucHTML += '<div class="paper-card">' +
                '<a href="' + metniGuvendeGoster(link) + '" target="_blank" rel="noopener noreferrer" class="paper-title">' + (index + 1) + '. ' + guvenliBaslik + '</a>' +
                '<div class="paper-meta">👤 ' + guvenliYazarlar + ' | 📅 ' + yil + ' | 📈 Atıf: <b>' + atif + '</b></div>' +
                '<button class="cite-btn" data-cite="' + encodeURIComponent(apaAtif) + '">📋 APA Alıntıyı Kopyala</button>' +
                '</div>';
        });

        sonucHTML += '<br><small>🔗 Tüm sonuçlar: <a href="' + scholarLink + '" target="_blank" rel="noopener noreferrer" style="color:#7aa2f7;">Google Akademik\'te Aç</a></small>';
        return sonucHTML;
    } catch (error) {
        return '⚠️ Canlı veritabanına erişilemedi. Doğrudan <a href="' + scholarLink + '" target="_blank" rel="noopener noreferrer" style="color:#7aa2f7;">Google Akademik\'te "' + guvenliKonu + '" araması yapmak için tıklayın</a>.';
    }
}

async function akademikYanitUret(mesaj) {
    const kucukMesaj = mesaj.toLowerCase();

    if (kucukMesaj.startsWith("özetle:")) {
        const metin = mesaj.substring(7).trim();
        const cumleler = metin.match(/[^.!?]+[.!?]+/g);
        if (!cumleler || cumleler.length < 2) {
            return "Özet çıkarabilmem için en az 2-3 noktalı cümleden oluşan bir metin yapıştırmalısın.";
        }
        const ortaIndex = Math.floor(cumleler.length / 2);
        const ozet = [cumleler.at(0), cumleler.at(ortaIndex), cumleler.at(-1)];
        const benzersizOzet = Array.from(new Set(ozet)).join(" ");
        return '📑 <b>Naim\'in Metin Özeti:</b><br><br><i>"' + benzersizOzet.trim() + '"</i>';
    }

    if (kucukMesaj.startsWith("öğret:")) {
        const icerik = mesaj.substring(6).split("=");
        if (icerik.length === 2) {
            const kavram = icerik.at(0).trim().toLowerCase();
            const aciklama = icerik.at(1).trim();
            akademikHafiza[kavram] = aciklama;
            try {
                localStorage.setItem("naimAkademikHafiza", JSON.stringify(akademikHafiza));
            } catch (e) { }
            return '✅ Kavramı hafızama kaydettim! <b>"' + kavram + '"</b> sorduğunda tanımını hemen getireceğim.';
        }
        return "❌ Hatalı format! Şu şekilde kullanmalısın: <b>öğret: kavram = tanımı</b>";
    }

    if (kucukMesaj.startsWith("makale:") || kucukMesaj.startsWith("ara:")) {
        const parcalar = mesaj.split(":");
        const konu = parcalar.slice(1).join(":").trim();
        if (!konu) return "Lütfen aranacak konuyu yazın. Örn: <b>makale: derin öğrenme</b>";
        return await makaleAraGetir(konu);
    }

    for (let anahtar in akademikHafiza) {
        if (kucukMesaj.includes(anahtar)) {
            return akademikHafiza[anahtar];
        }
    }

    return await makaleAraGetir(mesaj);
}

sendBtn.addEventListener("click", mesajGonder);
userInput.addEventListener("keypress", function (e) {
    if (e.key === "Enter") mesajGonder();
});

document.querySelectorAll(".quick-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
        userInput.value = btn.getAttribute("data-msg");
        mesajGonder();
    });
});

chatBox.addEventListener("click", function (e) {
    if (e.target.classList.contains("cite-btn")) {
        const atifMetni = decodeURIComponent(e.target.getAttribute("data-cite"));
        if (navigator.clipboard) {
            navigator.clipboard.writeText(atifMetni).then(function () {
                alert("Naim APA kaynakça formatını panoya kopyaladı:\n\n" + atifMetni);
            });
        } else {
            prompt("Kopyalamak için Ctrl+C yapın:", atifMetni);
        }
    }
});

document.getElementById("resetBtn").addEventListener("click", function () {
    try { localStorage.removeItem("naimAkademikHafiza"); } catch (e) { }
    location.reload();
});

let pomoSaniye = 25 * 60;
let pomoInterval = null;

document.getElementById("pomoStartBtn").addEventListener("click", function () {
    if (pomoInterval) return;
    pomoInterval = setInterval(function () {
        if (pomoSaniye <= 0) {
            clearInterval(pomoInterval);
            pomoInterval = null;
            alert("🎉 Naim bildiriyor: 25 dakikalık akademik odaklanma seansı tamamlandı!");
            return;
        }
        pomoSaniye--;
        const dk = String(Math.floor(pomoSaniye / 60)).padStart(2, "0");
        const sn = String(pomoSaniye % 60).padStart(2, "0");
        document.getElementById("pomoTimer").innerText = dk + ":" + sn;
    }, 1000);
});

document.getElementById("pomoResetBtn").addEventListener("click", function () {
    clearInterval(pomoInterval);
    pomoInterval = null;
    pomoSaniye = 25 * 60;
    document.getElementById("pomoTimer").innerText = "25:00";
});
// JavaScript source code
