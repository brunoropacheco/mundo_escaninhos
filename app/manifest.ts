import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Mundo dos Escaninhos',
    short_name: 'Escaninhos',
    description: 'Sistema de gestão anual de escaninhos escolares — ciclo 2027',
    start_url: '/alunos',
    display: 'standalone',
    background_color: '#F4F4F6',
    theme_color: '#3730A3',
    lang: 'pt-BR',
    icons: [
      {
        src: '/icons/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}
