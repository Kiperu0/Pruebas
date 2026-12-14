const WEATHER_REFRESH_INTERVAL = 15 * 60 * 1000;
const WEATHER_TIME_ZONE = 'Europe/Madrid';

function getMadridLocalTime() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: WEATHER_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}T${values.hour}:${values.minute}`;
}

function formatTemperature(value) {
  if (!Number.isFinite(value)) {
    throw new Error('La respuesta del servicio meteorológico no contiene una temperatura válida');
  }
  return `${Math.round(value)}°`;
}

async function loadWeather() {
  const section = document.getElementById('tiempo');
  const updatedLabel = document.getElementById('weather-updated');
  if (!section || !updatedLabel) return;

  try {
    const latitude = Number(section.dataset.latitude);
    const longitude = Number(section.dataset.longitude);
    const query = new URLSearchParams({
      latitude: String(latitude),
      longitude: String(longitude),
      current: 'temperature_2m',
      hourly: 'temperature_2m',
      daily: 'temperature_2m_max,temperature_2m_min,sunrise,sunset',
      timezone: WEATHER_TIME_ZONE,
      forecast_days: '2'
    });
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 12000);
    let weather;
    try {
      const response = await fetch(`https://api.open-meteo.com/v1/forecast?${query}`, {
        cache: 'no-store',
        signal: controller.signal
      });
      if (!response.ok) {
        throw new Error(`Open-Meteo respondió con estado ${response.status}`);
      }
      weather = await response.json();
    } finally {
      window.clearTimeout(timeout);
    }

    const currentTemperature = weather.current?.temperature_2m;
    const maximum = weather.daily?.temperature_2m_max?.[0];
    const minimum = weather.daily?.temperature_2m_min?.[0];
    const sunrise = weather.daily?.sunrise?.[0];
    const sunset = weather.daily?.sunset?.[0];
    const hours = weather.hourly?.time;
    const temperatures = weather.hourly?.temperature_2m;

    if (![currentTemperature, maximum, minimum].every(Number.isFinite) ||
        typeof sunrise !== 'string' || typeof sunset !== 'string' ||
        !Array.isArray(hours) || !Array.isArray(temperatures)) {
      throw new Error('La respuesta meteorológica está incompleta');
    }

    const firstHour = hours.findIndex((hour) => hour >= getMadridLocalTime());
    if (firstHour < 0) {
      throw new Error('No hay previsión horaria disponible');
    }

    const forecast = [];
    for (let index = firstHour; index < hours.length && forecast.length < 6; index += 2) {
      if (!Number.isFinite(temperatures[index])) {
        throw new Error('La previsión horaria contiene una temperatura no válida');
      }
      forecast.push({ hour: hours[index], temperature: temperatures[index] });
    }
    if (forecast.length !== 6) {
      throw new Error('No hay suficientes horas de previsión');
    }

    document.getElementById('grados').textContent = formatTemperature(currentTemperature);
    document.getElementById('minmax').textContent =
      `↑${formatTemperature(maximum)} ↓${formatTemperature(minimum)}`;

    const graph = document.getElementById('grafica');
    const bars = Array.from(graph.children);
    const values = forecast.map(({ temperature }) => temperature);
    const low = Math.min(...values);
    const range = Math.max(...values) - low;
    forecast.forEach(({ hour, temperature }, index) => {
      bars[index].querySelector('span').textContent = formatTemperature(temperature);
      bars[index].querySelector('time').textContent = `${hour.slice(11, 13)}h`;
      bars[index].querySelector('i').style.setProperty(
        '--alto',
        `${(range === 0 ? 2.6 : 1.1 + ((temperature - low) / range) * 3.3).toFixed(2)}rem`
      );
    });

    document.getElementById('salida').textContent = sunrise.slice(11, 16);
    document.getElementById('puesta').textContent = sunset.slice(11, 16);
    updatedLabel.textContent = `Actualizado a las ${new Intl.DateTimeFormat('es-ES', {
      timeZone: WEATHER_TIME_ZONE,
      hour: '2-digit',
      minute: '2-digit'
    }).format(new Date())}`;
  } catch (error) {
    updatedLabel.textContent = 'No se pudo actualizar el tiempo.';
    console.error('No se pudo cargar el tiempo actual:', error);
  }
}

async function checkDatabaseConnection() {
  try {
    const response = await fetch('/api/health', {
      headers: { Accept: 'application/json' }
    });

    if (!response.ok) {
      throw new Error(`La API respondió con estado ${response.status}`);
    }

    const status = await response.json();
    if (!status.ok || status.database !== 'connected') {
      throw new Error('La base de datos no está disponible');
    }
  } catch (error) {
    console.warn('No se pudo comprobar la conexión con MongoDB:', error);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  checkDatabaseConnection();
  loadWeather();
  window.setInterval(loadWeather, WEATHER_REFRESH_INTERVAL);
});
