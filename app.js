const searchForm = document.querySelector("#search-form");
const cityInput = document.querySelector("#city-search");
const searchMessage = document.querySelector("#search-message");
const weatherPanel = document.querySelector("#weather-panel");
const unitButtons = document.querySelectorAll(".unit-button");

let currentUnit = "celsius";
let selectedPlace = { name: "London", admin1: "England", country: "United Kingdom", latitude: 51.5072, longitude: -0.1276, timezone: "Europe/London" };

const weatherTypes = {
  0: ["Clear sky", "☀️"],
  1: ["Mostly clear", "🌤️"],
  2: ["Partly cloudy", "⛅"],
  3: ["Overcast", "☁️"],
  45: ["Foggy", "🌫️"],
  48: ["Rime fog", "🌫️"],
  51: ["Light drizzle", "🌦️"],
  53: ["Drizzle", "🌦️"],
  55: ["Heavy drizzle", "🌧️"],
  56: ["Freezing drizzle", "🌧️"],
  57: ["Freezing drizzle", "🌧️"],
  61: ["Light rain", "🌦️"],
  63: ["Rain", "🌧️"],
  65: ["Heavy rain", "🌧️"],
  66: ["Freezing rain", "🌧️"],
  67: ["Heavy freezing rain", "🌧️"],
  71: ["Light snow", "🌨️"],
  73: ["Snow", "🌨️"],
  75: ["Heavy snow", "❄️"],
  77: ["Snow grains", "🌨️"],
  80: ["Rain showers", "🌦️"],
  81: ["Rain showers", "🌧️"],
  82: ["Heavy showers", "🌧️"],
  85: ["Snow showers", "🌨️"],
  86: ["Heavy snow showers", "❄️"],
  95: ["Thunderstorm", "⛈️"],
  96: ["Thunderstorm & hail", "⛈️"],
  99: ["Thunderstorm & hail", "⛈️"]
};

function conditionFor(code, isDay = true) {
  if (code === 0 && !isDay) return ["Clear night", "🌙"];
  if (code === 1 && !isDay) return ["Mostly clear", "🌙"];
  return weatherTypes[code] || ["Conditions unavailable", "🌡️"];
}

function temperature(value) {
  return `${Math.round(value)}°`;
}

function displayPlace(place) {
  const parts = [place.admin1, place.country].filter((part) => part && part !== place.name);
  document.querySelector("#location-name").textContent = place.name;
  document.querySelector("#location-meta").textContent = parts.join(", ");
}

function renderForecast(daily) {
  const grid = document.querySelector("#forecast-grid");
  const formatter = new Intl.DateTimeFormat(undefined, { weekday: "short", timeZone: "UTC" });
  grid.replaceChildren(...daily.time.map((date, index) => {
    const condition = conditionFor(daily.weather_code[index]);
    const day = document.createElement("article");
    day.className = `forecast-day${index === 0 ? " today" : ""}`;
    day.innerHTML = `
      <span class="day-name">${index === 0 ? "Today" : formatter.format(new Date(`${date}T12:00:00Z`))}</span>
      <span class="day-icon" aria-hidden="true">${condition[1]}</span>
      <span class="day-description">${condition[0]}</span>
      <span class="day-temps"><strong>${temperature(daily.temperature_2m_max[index])}</strong><span>${temperature(daily.temperature_2m_min[index])}</span></span>
    `;
    return day;
  }));
}

async function loadWeather(place = selectedPlace) {
  weatherPanel.setAttribute("aria-busy", "true");
  searchMessage.textContent = "";
  displayPlace(place);

  const params = new URLSearchParams({
    latitude: place.latitude,
    longitude: place.longitude,
    current: "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m",
    daily: "weather_code,temperature_2m_max,temperature_2m_min",
    temperature_unit: currentUnit,
    wind_speed_unit: currentUnit === "celsius" ? "kmh" : "mph",
    timezone: "auto",
    forecast_days: "7"
  });

  try {
    const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`);
    if (!response.ok) throw new Error("Weather service is temporarily unavailable. Please try again.");
    const data = await response.json();
    const current = data.current;
    const condition = conditionFor(current.weather_code, current.is_day === 1);
    const unitLabel = currentUnit === "celsius" ? "km/h" : "mph";

    document.querySelector("#current-temperature").innerHTML = `${Math.round(current.temperature_2m)}<span>°</span>`;
    document.querySelector("#current-description").textContent = condition[0];
    document.querySelector("#current-icon").textContent = condition[1];
    document.querySelector("#feels-like").textContent = temperature(current.apparent_temperature);
    document.querySelector("#wind-speed").textContent = `${Math.round(current.wind_speed_10m)} ${unitLabel}`;
    document.querySelector("#humidity").textContent = `${current.relative_humidity_2m}%`;

    const date = new Date(`${current.time.slice(0, 10)}T12:00:00Z`);
    document.querySelector("#local-date").textContent = new Intl.DateTimeFormat(undefined, {
      weekday: "long", month: "long", day: "numeric", timeZone: "UTC"
    }).format(date).toUpperCase();
    renderForecast(data.daily);
    selectedPlace = place;
  } catch (error) {
    searchMessage.textContent = error instanceof Error ? error.message : "Unable to load weather. Please try again.";
  } finally {
    weatherPanel.setAttribute("aria-busy", "false");
  }
}

async function searchCity(query) {
  const params = new URLSearchParams({ name: query, count: "5", language: "en", format: "json" });
  const response = await fetch(`https://geocoding-api.open-meteo.com/v1/search?${params}`);
  if (!response.ok) throw new Error("City search is temporarily unavailable. Please try again.");
  const data = await response.json();
  if (!data.results?.length) throw new Error(`No places found for "${query}". Try another city.`);
  return data.results;
}

searchForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const query = cityInput.value.trim();
  if (!query) return;
  searchMessage.textContent = "Searching...";
  try {
    const places = await searchCity(query);
    await loadWeather(places[0]);
  } catch (error) {
    searchMessage.textContent = error instanceof Error ? error.message : "Unable to search for that city.";
  }
});

document.querySelectorAll(".city-chip").forEach((button) => {
  button.addEventListener("click", async () => {
    cityInput.value = button.dataset.city;
    searchMessage.textContent = "Searching...";
    try {
      const places = await searchCity(button.dataset.city);
      await loadWeather(places[0]);
    } catch (error) {
      searchMessage.textContent = error instanceof Error ? error.message : "Unable to search for that city.";
    }
  });
});

unitButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const unit = button.dataset.unit;
    if (unit === currentUnit) return;
    currentUnit = unit;
    unitButtons.forEach((item) => {
      const active = item === button;
      item.classList.toggle("active", active);
      item.setAttribute("aria-pressed", String(active));
    });
    loadWeather();
  });
});

loadWeather();
