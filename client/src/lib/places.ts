export interface Place {
  name: string;
  region: string;
  lat: number;
  lng: number;
}

export const PLACES: Place[] = [
  { name: 'Delhi', region: 'Delhi', lat: 28.6139, lng: 77.209 },
  { name: 'Mumbai', region: 'Maharashtra', lat: 19.076, lng: 72.8777 },
  { name: 'Bengaluru', region: 'Karnataka', lat: 12.9716, lng: 77.5946 },
  { name: 'Chennai', region: 'Tamil Nadu', lat: 13.0827, lng: 80.2707 },
  { name: 'Kolkata', region: 'West Bengal', lat: 22.5726, lng: 88.3639 },
  { name: 'Hyderabad', region: 'Telangana', lat: 17.385, lng: 78.4867 },
  { name: 'Pune', region: 'Maharashtra', lat: 18.5204, lng: 73.8567 },
  { name: 'Ahmedabad', region: 'Gujarat', lat: 23.0225, lng: 72.5714 },
  { name: 'Jaipur', region: 'Rajasthan', lat: 26.9124, lng: 75.7873 },
  { name: 'Udaipur', region: 'Rajasthan', lat: 24.5854, lng: 73.7125 },
  { name: 'Jodhpur', region: 'Rajasthan', lat: 26.2389, lng: 73.0243 },
  { name: 'Jaisalmer', region: 'Rajasthan', lat: 26.9157, lng: 70.9083 },
  { name: 'Ajmer', region: 'Rajasthan', lat: 26.4499, lng: 74.6399 },
  { name: 'Pushkar', region: 'Rajasthan', lat: 26.4898, lng: 74.5511 },
  { name: 'Mount Abu', region: 'Rajasthan', lat: 24.5926, lng: 72.7156 },
  { name: 'Ranthambore', region: 'Rajasthan', lat: 26.0173, lng: 76.5026 },
  { name: 'Agra', region: 'Uttar Pradesh', lat: 27.1767, lng: 78.0081 },
  { name: 'Varanasi', region: 'Uttar Pradesh', lat: 25.3176, lng: 82.9739 },
  { name: 'Lucknow', region: 'Uttar Pradesh', lat: 26.8467, lng: 80.9462 },
  { name: 'Rishikesh', region: 'Uttarakhand', lat: 30.0869, lng: 78.2676 },
  { name: 'Haridwar', region: 'Uttarakhand', lat: 29.9457, lng: 78.1642 },
  { name: 'Dehradun', region: 'Uttarakhand', lat: 30.3165, lng: 78.0322 },
  { name: 'Mussoorie', region: 'Uttarakhand', lat: 30.4598, lng: 78.0644 },
  { name: 'Nainital', region: 'Uttarakhand', lat: 29.3919, lng: 79.4542 },
  { name: 'Shimla', region: 'Himachal Pradesh', lat: 31.1048, lng: 77.1734 },
  { name: 'Manali', region: 'Himachal Pradesh', lat: 32.2432, lng: 77.1892 },
  { name: 'Kasol', region: 'Himachal Pradesh', lat: 32.01, lng: 77.315 },
  { name: 'Dharamshala', region: 'Himachal Pradesh', lat: 32.219, lng: 76.3234 },
  { name: 'Kaza', region: 'Himachal Pradesh', lat: 32.2276, lng: 78.071 },
  { name: 'Amritsar', region: 'Punjab', lat: 31.634, lng: 74.8723 },
  { name: 'Chandigarh', region: 'Chandigarh', lat: 30.7333, lng: 76.7794 },
  { name: 'Leh', region: 'Ladakh', lat: 34.1526, lng: 77.5771 },
  { name: 'Srinagar', region: 'Jammu and Kashmir', lat: 34.0837, lng: 74.7973 },
  { name: 'Goa', region: 'Goa', lat: 15.4909, lng: 73.8278 },
  { name: 'Gokarna', region: 'Karnataka', lat: 14.5479, lng: 74.3188 },
  { name: 'Hampi', region: 'Karnataka', lat: 15.335, lng: 76.46 },
  { name: 'Mysuru', region: 'Karnataka', lat: 12.2958, lng: 76.6394 },
  { name: 'Coorg', region: 'Karnataka', lat: 12.4244, lng: 75.7382 },
  { name: 'Ooty', region: 'Tamil Nadu', lat: 11.4102, lng: 76.695 },
  { name: 'Pondicherry', region: 'Puducherry', lat: 11.9416, lng: 79.8083 },
  { name: 'Madurai', region: 'Tamil Nadu', lat: 9.9252, lng: 78.1198 },
  { name: 'Rameswaram', region: 'Tamil Nadu', lat: 9.2876, lng: 79.3129 },
  { name: 'Kanyakumari', region: 'Tamil Nadu', lat: 8.0883, lng: 77.5385 },
  { name: 'Kochi', region: 'Kerala', lat: 9.9312, lng: 76.2673 },
  { name: 'Munnar', region: 'Kerala', lat: 10.0889, lng: 77.0595 },
  { name: 'Alleppey', region: 'Kerala', lat: 9.4981, lng: 76.3388 },
  { name: 'Varkala', region: 'Kerala', lat: 8.7379, lng: 76.7163 },
  { name: 'Lonavala', region: 'Maharashtra', lat: 18.7546, lng: 73.4062 },
  { name: 'Mahabaleshwar', region: 'Maharashtra', lat: 17.9237, lng: 73.6586 },
  { name: 'Nashik', region: 'Maharashtra', lat: 19.9975, lng: 73.7898 },
  { name: 'Aurangabad', region: 'Maharashtra', lat: 19.8762, lng: 75.3433 },
  { name: 'Darjeeling', region: 'West Bengal', lat: 27.041, lng: 88.2663 },
  { name: 'Gangtok', region: 'Sikkim', lat: 27.3389, lng: 88.6065 },
  { name: 'Shillong', region: 'Meghalaya', lat: 25.5788, lng: 91.8933 },
  { name: 'Guwahati', region: 'Assam', lat: 26.1445, lng: 91.7362 },
  { name: 'Bhubaneswar', region: 'Odisha', lat: 20.2961, lng: 85.8245 },
  { name: 'Puri', region: 'Odisha', lat: 19.8135, lng: 85.8312 },
  { name: 'Khajuraho', region: 'Madhya Pradesh', lat: 24.8318, lng: 79.9199 },
  { name: 'Bhopal', region: 'Madhya Pradesh', lat: 23.2599, lng: 77.4126 },
  { name: 'Indore', region: 'Madhya Pradesh', lat: 22.7196, lng: 75.8577 },
  { name: 'Bhuj', region: 'Gujarat', lat: 23.242, lng: 69.6669 },
  { name: 'Dwarka', region: 'Gujarat', lat: 22.2394, lng: 68.9678 },
  { name: 'Port Blair', region: 'Andaman and Nicobar', lat: 11.6234, lng: 92.7265 },
  { name: 'Kathmandu', region: 'Nepal', lat: 27.7172, lng: 85.324 },
  { name: 'Pokhara', region: 'Nepal', lat: 28.2096, lng: 83.9856 },
  { name: 'Colombo', region: 'Sri Lanka', lat: 6.9271, lng: 79.8612 },
  { name: 'Dubai', region: 'UAE', lat: 25.2048, lng: 55.2708 },
  { name: 'Bangkok', region: 'Thailand', lat: 13.7563, lng: 100.5018 },
  { name: 'Phuket', region: 'Thailand', lat: 7.8804, lng: 98.3923 },
  { name: 'Singapore', region: 'Singapore', lat: 1.3521, lng: 103.8198 },
  { name: 'Bali', region: 'Indonesia', lat: -8.6705, lng: 115.2126 },
  { name: 'London', region: 'United Kingdom', lat: 51.5072, lng: -0.1276 },
  { name: 'Paris', region: 'France', lat: 48.8566, lng: 2.3522 },
];

export function searchPlaces(query: string, limit = 6): Place[] {
  const q = query.trim().toLowerCase();
  if (q.length === 0) return [];
  const starts = PLACES.filter((p) => p.name.toLowerCase().startsWith(q));
  const contains = PLACES.filter((p) => !p.name.toLowerCase().startsWith(q) && `${p.name} ${p.region}`.toLowerCase().includes(q));
  return [...starts, ...contains].slice(0, limit);
}

export function findPlace(name: string): Place | null {
  const q = name.trim().toLowerCase();
  return PLACES.find((p) => p.name.toLowerCase() === q) ?? null;
}
