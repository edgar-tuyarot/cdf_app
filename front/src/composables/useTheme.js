import { ref } from 'vue'

const isDarkMode = ref(true)

export function useTheme() {
  const initTheme = () => {
    document.documentElement.setAttribute('data-theme', 'dark')
    localStorage.setItem('theme', 'dark')
  }

  const setTheme = () => {
    isDarkMode.value = true
    document.documentElement.setAttribute('data-theme', 'dark')
    localStorage.setItem('theme', 'dark')
  }

  const toggleTheme = () => {
    setTheme()
  }

  return {
    isDarkMode,
    toggleTheme,
    initTheme,
    setTheme
  }
}
