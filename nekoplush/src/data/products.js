export const products = [
  { id: 1, name: 'Венти', price: 1490, image: '/images/venti.png' },
  { id: 2, name: 'Арлекино', price: 1690, image: '/images/arlecchino.png' },
  { id: 3, name: 'Колокольный зверь', price: 1890, image: '/images/plush-3.png' },
  { id: 4, name: 'Айзек', price: 1390, image: '/images/isaac.png' },
  { id: 5, name: 'Макима', price: 990, image: '/images/makima.png' },
  { id: 6, name: 'Дьяволо', price: 1590, image: '/images/diavolo.png', letterboxed: true },
  { id: 7, name: 'Крис', price: 1490, image: '/images/kris.png', letterboxed: true },
  { id: 8, name: 'Нико', price: 1690, image: '/images/niko.png', letterboxed: true },
  { id: 9, name: 'Рыцарь', price: 1790, image: '/images/knight.png' },
  { id: 10, name: 'Фрирен', price: 1890, image: '/images/frieren.png' },
];
export const formatPrice = (price) => `${price.toLocaleString('ru-RU')} ₽`;
