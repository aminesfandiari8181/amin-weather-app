// ====== CONFIG ======
const API_KEY = "1286fac3d425ae65caeaf65cc4074053";
const OPENWEATHERMAP_API = "https://api.openweathermap.org/data/2.5";

// ====== Elements ======
const cityInput = document.getElementById("cityInput");
const searchBtn = document.getElementById("searchBtn");
const geoBtn = document.getElementById("geoBtn");
const themeToggle = document.getElementById("themeToggle");
const clearHistoryBtn = document.getElementById("clearHistoryBtn");

const currentCard = document.getElementById("current");
const forecastCard = document.getElementById("forecast");
const forecastGrid = document.getElementById("forecastGrid");

const cityNameEl = document.getElementById("cityName");
const dateEl = document.getElementById("date");
const iconEl = document.getElementById("icon");
const tempEl = document.getElementById("temp");
const feelsEl = document.getElementById("feels");
const descEl = document.getElementById("desc");
const humidityEl = document.getElementById("humidity");
const windEl = document.getElementById("wind");
const pressureEl = document.getElementById("pressure");

const loader = document.getElementById("loader");
const errorBox = document.getElementById("error");
const chipsWrap = document.getElementById("chips");

const LS_RECENTS = "amin_weather_recents";
const LS_THEME = "amin_weather_theme";

// دیکشنری تبدیل نام شهرهای فارسی به انگلیسی
const persianToEnglishCities = {
  تهران: "Tehran",
  شیراز: "Shiraz",
  مشهد: "Mashhad",
  اصفهان: "Isfahan",
  تبریز: "Tabriz",
  اهواز: "Ahvaz",
  رشت: "Rasht",
  کرمان: "Kerman",
  یزد: "Yazd",
  ارومیه: "Urmia",
  مادرید: "Madrid",
  پاریس: "Paris",
  لندن: "London",
};

// ====== Helpers ======
const show = (el) => el.classList.remove("hidden");
const hide = (el) => el.classList.add("hidden");

function setTheme(initial = false) {
  const saved = localStorage.getItem(LS_THEME);
  if (initial) {
    if (saved === "light") document.body.classList.add("light");
    return;
  }
  document.body.classList.toggle("light");
  localStorage.setItem(
    LS_THEME,
    document.body.classList.contains("light") ? "light" : "dark"
  );
  themeToggle.textContent = document.body.classList.contains("light")
    ? "☀️"
    : "🌙";
}
setTheme(true);
themeToggle.textContent = document.body.classList.contains("light")
  ? "☀️"
  : "🌙";
themeToggle.addEventListener("click", () => setTheme());

function fmtDate(d) {
  return d.toLocaleDateString("fa-IR", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function getRecents() {
  try {
    return JSON.parse(localStorage.getItem(LS_RECENTS)) || [];
  } catch {
    return [];
  }
}
function saveRecent(q) {
  let arr = getRecents().filter((x) => x.toLowerCase() !== q.toLowerCase());
  arr.unshift(q);
  arr = arr.slice(0, 8);
  localStorage.setItem(LS_RECENTS, JSON.stringify(arr));
  renderChips();
}
function renderChips() {
  const arr = getRecents();
  chipsWrap.innerHTML = "";
  if (arr.length > 0) {
    arr.forEach((q) => {
      const b = document.createElement("button");
      b.className = "chip";
      b.textContent = q;
      b.onclick = () => {
        cityInput.value = q;
        handleSearch();
      };
      chipsWrap.appendChild(b);
    });
    show(chipsWrap);
  } else {
    hide(chipsWrap);
  }
}
renderChips();

function clearHistory() {
  localStorage.removeItem(LS_RECENTS);
  renderChips();
}

function buildIconUrl(code) {
  return `https://openweathermap.org/img/wn/${code}@2x.png`;
}

function showMessage(type, message) {
  errorBox.className = `message-box ${type}`;
  errorBox.innerHTML = `<p>${message}</p>`;
  show(errorBox);
  hide(currentCard);
  hide(forecastCard);
}

async function fetchWeather(query) {
  hide(errorBox);
  show(loader);

  const persianName = query.toLowerCase();
  const englishName = persianToEnglishCities[persianName];

  let finalQuery = englishName || query;
  let url = `${OPENWEATHERMAP_API}/weather?q=${encodeURIComponent(
    finalQuery
  )}&units=metric&appid=${API_KEY}&lang=fa`;

  try {
    let res = await fetch(url);
    let data = await res.json();

    // Fallback for Iran cities if direct search fails
    if (!res.ok && !query.includes(",")) {
      finalQuery = `${query},IR`;
      url = `${OPENWEATHERMAP_API}/weather?q=${encodeURIComponent(
        finalQuery
      )}&units=metric&appid=${API_KEY}&lang=fa`;
      res = await fetch(url);
      data = await res.json();
    }

    if (res.status === 401) {
      throw new Error("API Key نامعتبر است. لطفاً کلید صحیح را وارد کنید.");
    }

    if (!res.ok) {
      throw new Error(
        "شهر مورد نظر پیدا نشد. لطفاً نام صحیح شهر را وارد کنید."
      );
    }

    return data;
  } catch (err) {
    throw err;
  } finally {
    hide(loader);
  }
}

async function fetchAndRenderForecast(lat, lon) {
  try {
    const url = `${OPENWEATHERMAP_API}/forecast?lat=${lat}&lon=${lon}&appid=${API_KEY}&units=metric&lang=fa`;
    const res = await fetch(url);
    if (!res.ok) throw new Error("خطا در دریافت پیش‌بینی.");
    const data = await res.json();

    const days = summarizeForecast(data.list);
    renderForecast(days);
  } catch (err) {
    showMessage("error", err.message);
  }
}

function summarizeForecast(list) {
  const byDay = {};
  list.forEach((item) => {
    const d = new Date(item.dt * 1000);
    const key = d.toLocaleDateString("fa-IR");
    if (!byDay[key]) {
      byDay[key] = { temps: [], icons: [], dates: [] };
    }
    byDay[key].temps.push(item.main.temp);
    byDay[key].icons.push(item.weather[0].icon);
    byDay[key].dates.push(d);
  });

  const days = Object.entries(byDay).map(([faDate, obj]) => {
    const min = Math.round(Math.min(...obj.temps));
    const max = Math.round(Math.max(...obj.temps));
    const idx = obj.dates.reduce((bestIdx, d, i) => {
      const curDist = Math.abs(d.getHours() - 12);
      const bestDist = Math.abs(obj.dates[bestIdx].getHours() - 12);
      return curDist < bestDist ? i : bestIdx;
    }, 0);
    return {
      faDate,
      min,
      max,
      icon: obj.icons[idx],
      weekday: obj.dates[0].toLocaleDateString("fa-IR", { weekday: "short" }),
    };
  });

  return days.slice(0, 5);
}

function renderCurrent(data) {
  const { name, sys, main, weather, wind } = data;
  cityNameEl.textContent = `${name}, ${sys.country}`;
  tempEl.textContent = `${Math.round(main.temp)}°`;
  feelsEl.textContent = `Feels like ${Math.round(main.feels_like)}°`;
  descEl.textContent = weather[0].description;
  humidityEl.textContent = `${main.humidity}%`;
  windEl.textContent = `${(wind.speed * 3.6).toFixed(0)} km/h`;
  pressureEl.textContent = `${main.pressure} hPa`;
  iconEl.src = buildIconUrl(weather[0].icon);
  iconEl.alt = weather[0].main;
  show(currentCard);
  return data.coord;
}

function renderForecast(days) {
  forecastGrid.innerHTML = "";
  days.forEach((d) => {
    const card = document.createElement("div");
    card.className = "forecast-item";
    card.innerHTML = `
      <div class="forecast-day">${d.weekday}</div>
      <img src="${buildIconUrl(d.icon)}" alt="">
      <div class="minmax">
        <span class="min">${d.min}°</span> / <span class="max">${d.max}°</span>
      </div>
      <div class="date">${d.faDate}</div>
    `;
    forecastGrid.appendChild(card);
  });
  show(forecastCard);
}

async function handleSearch() {
  const q = cityInput.value.trim();
  if (!q) {
    showMessage("info", "لطفاً نام شهر را وارد کنید.");
    return;
  }

  show(loader);
  hide(currentCard);
  hide(forecastCard);
  hide(errorBox);

  try {
    const currentData = await fetchWeather(q);
    const coord = renderCurrent(currentData);
    await fetchAndRenderForecast(coord.lat, coord.lon);
    saveRecent(currentData.name);
  } catch (err) {
    showMessage("error", err.message);
  } finally {
    hide(loader);
  }
}

// Event listeners
searchBtn.addEventListener("click", handleSearch);
cityInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") handleSearch();
});
clearHistoryBtn.addEventListener("click", clearHistory);

geoBtn.addEventListener("click", () => {
  if (!navigator.geolocation) {
    showMessage("error", "مرورگر شما از موقعیت مکانی پشتیبانی نمی‌کند.");
    return;
  }
  hide(errorBox);
  show(loader);
  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      try {
        const { latitude: lat, longitude: lon } = pos.coords;
        const url = `${OPENWEATHERMAP_API}/weather?lat=${lat}&lon=${lon}&appid=${API_KEY}&units=metric&lang=fa`;
        const res = await fetch(url);
        const data = await res.json();
        if (res.ok) {
          cityInput.value = `${data.name},${data.sys?.country ?? ""}`;
          const coord = renderCurrent(data);
          await fetchAndRenderForecast(coord.lat, coord.lon);
          saveRecent(data.name);
        } else {
          throw new Error(data?.message || "خطا در گرفتن موقعیت");
        }
      } catch (err) {
        showMessage("error", err.message || "خطا در دریافت اطلاعات موقعیت");
      } finally {
        hide(loader);
      }
    },
    (err) => {
      hide(loader);
      showMessage("error", "اجازه دسترسی به موقعیت داده نشد.");
    },
    { enableHighAccuracy: true, timeout: 10000 }
  );
});

if (!getRecents().length) {
  cityInput.value = "تهران";
  handleSearch();
}
