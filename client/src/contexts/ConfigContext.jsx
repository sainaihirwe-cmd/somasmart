import { createContext, useContext, useEffect, useState } from 'react';
import { get } from '../services/api';

const DEFAULT = {
  platformName: 'SomaSmart', registrationOpen: true, maintenanceMode: false, aiAvailable: false,
  config: {
    levels: ['O-Level', 'A-Level'], years: { 'O-Level': ['S1', 'S2', 'S3'], 'A-Level': ['S4', 'S5', 'S6'] }, languages: ['en', 'rw', 'fr'],
    resourceTypes: ['notes', 'document', 'presentation', 'video', 'past_paper', 'other'], categories: ['CBC', 'National Exam Prep', 'Revision', 'Reference', 'Other'],
    scholarshipStatuses: ['interested', 'preparing_documents', 'applied', 'accepted', 'rejected'], maxUploadMb: 15,
  },
};

const ConfigContext = createContext(DEFAULT);
/** Public platform settings + enumerations (levels, years, ...) from GET /public/settings. Falls back to sane defaults offline. */
export const useConfig = () => useContext(ConfigContext);

export function ConfigProvider({ children }) {
  const [value, setValue] = useState(DEFAULT);
  useEffect(() => {
    get('/public/settings').then((r) => setValue({ ...DEFAULT, ...r.data, config: { ...DEFAULT.config, ...r.data.config } })).catch(() => {});
  }, []);
  return <ConfigContext.Provider value={value}>{children}</ConfigContext.Provider>;
}
