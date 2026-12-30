export type VenueType = 'discoteca' | 'sala' | 'pub' | 'bar';

export type Venue = {
  /** Identificador de OpenStreetMap: n123 (punto), w123 (edificio) o r123 (relación). */
  id: string;
  name: string;
  type: VenueType;
  latitude: number;
  longitude: number;
  address: string;
  city: string;
  /** Estilos deducidos de los datos públicos del local. */
  styles: string[];
  /** Horario en el formato original de OpenStreetMap. */
  hours: string | null;
  website: string | null;
  phone: string | null;
  /** true si viene del buscador rápido y faltan horario, web, etc. */
  partial?: boolean;
};
