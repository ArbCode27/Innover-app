import { Text } from "@/components/ui/text";
import { Image, View } from "react-native";

export type InnoverIconTone =
  "brand" | "critical" | "warning" | "info" | "success";

const MARK = require("../../assets/innover-mark.png");

/**
 * Emblema de la app Innover. El color de aviso vive en el contenedor;
 * el mark no se recolorea.
 */
export const InnoverIcon = ({
  size = 30,
}: {
  size?: number;
  tone?: InnoverIconTone;
}) => {
  return (
    <Image
      source={MARK}
      accessibilityLabel="Innover"
      resizeMode="contain"
      style={{ width: size, height: size }}
    />
  );
};

type OrgBrandLockupProps = {
  organizationName: string;
  organizationLogoUrl?: string | null;
  subtitle?: string;
};

const initialsFor = (name: string) =>
  name
    .split(/\s+/)
    .map((word) => word[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase() || "IN";

/**
 * Identidad de la organización. Si no hay logo, el nombre comercial
 * ocupa ese lugar. La línea inferior acredita la app.
 */
export const OrgBrandLockup = ({
  organizationName,
  organizationLogoUrl,
  subtitle,
}: OrgBrandLockupProps) => {
  const name = organizationName.trim() || "Innover";
  const detail = subtitle?.trim() ?? "";
  const logoUrl = organizationLogoUrl?.trim() || null;

  return (
    <View className="min-w-0 flex-1 flex-row items-center gap-2">
      <View className="relative size-11 items-center justify-center">
        {logoUrl ? (
          <Image
            source={{ uri: logoUrl }}
            accessibilityLabel={`Logo de ${name}`}
            resizeMode="contain"
            style={{ width: 40, height: 40 }}
          />
        ) : (
          <View
            accessibilityLabel={name}
            className="size-11 items-center justify-center rounded-xl bg-primary/15">
            <Text className="text-sm font-black text-primary">
              {initialsFor(name)}
            </Text>
          </View>
        )}
        {logoUrl ? (
          <View className="absolute -bottom-0.5 -right-0.5 size-5 items-center justify-center overflow-hidden rounded-full border border-background bg-black">
            <InnoverIcon size={16} />
          </View>
        ) : null}
      </View>
      <View className="min-w-0 flex-1 justify-center">
        <Text
          className="text-sm font-black tracking-tight text-foreground"
          numberOfLines={1}>
          {name}
        </Text>
        <Text
          className="text-[10px] font-extralight leading-none tracking-wide text-foreground"
          numberOfLines={1}>
          power by INNOVER
          {detail ? ` · ${detail}` : ""}
        </Text>
      </View>
    </View>
  );
};

export const InnoverLogo = () => {
  return <OrgBrandLockup organizationName="Innover" />;
};

export const InnoverSparkIcon = InnoverIcon;
export const BrandHeaderTitle = InnoverLogo;
