import HomeRoundedIcon from '@mui/icons-material/HomeRounded';
import GroupsRoundedIcon from '@mui/icons-material/GroupsRounded';
import WbSunnyRoundedIcon from '@mui/icons-material/WbSunnyRounded';
import PaymentsRoundedIcon from '@mui/icons-material/PaymentsRounded';
import BoltRoundedIcon from '@mui/icons-material/BoltRounded';
import AssessmentRoundedIcon from '@mui/icons-material/AssessmentRounded';
import SettingsRoundedIcon from '@mui/icons-material/SettingsRounded';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';

const iconMap = {
  home: HomeRoundedIcon,
  families: GroupsRoundedIcon,
  solar: WbSunnyRoundedIcon,
  payments: PaymentsRoundedIcon,
  usage: BoltRoundedIcon,
  reports: AssessmentRoundedIcon,
  settings: SettingsRoundedIcon,
  search: SearchRoundedIcon,
};

export default function AppIcon({ name, ...props }) {
  const Component = iconMap[name] || HomeRoundedIcon;
  return <Component {...props} />;
}
