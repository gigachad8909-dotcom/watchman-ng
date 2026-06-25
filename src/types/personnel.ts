// Add to Watchman-NG types
export interface Personnel {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  maritalStatus: 'single' | 'married' | 'other';
  familySize: number;
  householdSize: number;
  clusterId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PersonnelCluster {
  id: string;
  personnelIds: string[];
  centerLat: number;
  centerLng: number;
  radius: number;
  personnelCount: number;
  householdCount: number;
  score: number;
  interventionLevel: InterventionLevel;
  color: string;
  createdAt: string;
}

export type InterventionLevel = 
  | 'dpo-liaison'
  | 'dpo-beatty-patrol'
  | 'dpo-beatty-commander-intel'
  | 'full-response';

export interface SecurityDeployment {
  clusterCount: number;
  interventionLevel: InterventionLevel;
  description: string;
  actions: string[];
  requiredResources: {
    dpoLiaison: boolean;
    beattyPatrols: boolean;
    policePatrols: boolean;
    areaCommander: boolean;
    policeVehiclePindown: boolean;
    intelSharing: boolean;
    rapidResponse: boolean;
  };
}
