import type {
  SupervisorStackParamList,
  SupervisorTabParamList,
} from "@/app/navigation-types";
import { Icon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import { TeamTicketCard } from "@/features/supervisor/team-ticket-card";
import {
  groupTicketsByTechnician,
  sortTeamTickets,
} from "@/features/supervisor/ticket-scope";
import type { AppCaso } from "@/types/domain";
import type { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import type { CompositeNavigationProp } from "@react-navigation/native";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { UserRound } from "lucide-react-native";
import * as React from "react";
import { FlatList, Platform, View, type StyleProp, type ViewStyle } from "react-native";

type TeamListNavigation = CompositeNavigationProp<
  BottomTabNavigationProp<SupervisorTabParamList>,
  NativeStackNavigationProp<SupervisorStackParamList>
>;

type TeamListRow =
  | {
      kind: "header";
      key: string;
      technicianName: string;
      count: number;
      showDivider: boolean;
    }
  | {
      kind: "ticket";
      key: string;
      caso: AppCaso;
      showTechnician: boolean;
    };

type TeamTicketListProps = {
  tickets: AppCaso[];
  /**
   * Agrupa por técnico (vista Equipo). Con un técnico filtrado o cola personal,
   * conviene lista plana.
   */
  groupByTechnician?: boolean;
  contentContainerStyle?: StyleProp<ViewStyle>;
  refreshControl?: React.ReactElement;
};

const buildRows = (
  tickets: AppCaso[],
  groupByTechnician: boolean,
): TeamListRow[] => {
  if (!groupByTechnician) {
    return sortTeamTickets(tickets).map((caso) => ({
      kind: "ticket" as const,
      key: caso.id,
      caso,
      showTechnician: true,
    }));
  }

  const rows: TeamListRow[] = [];
  groupTicketsByTechnician(tickets).forEach((group, groupIndex) => {
    rows.push({
      kind: "header",
      key: `tech:${group.technicianName}`,
      technicianName: group.technicianName,
      count: group.tickets.length,
      showDivider: groupIndex > 0,
    });
    for (const caso of group.tickets) {
      rows.push({
        kind: "ticket",
        key: caso.id,
        caso,
        showTechnician: false,
      });
    }
  });
  return rows;
};

const TeamGroupHeader = ({
  technicianName,
  count,
  showDivider,
}: {
  technicianName: string;
  count: number;
  showDivider: boolean;
}) => (
  <View
    accessibilityRole="header"
    className={showDivider ? "mt-3 gap-2.5" : "gap-2.5"}
  >
    <View className="flex-row items-center gap-2.5 rounded-xl border border-border/80 bg-secondary/60 px-3 py-2.5">
      <View className="size-8 items-center justify-center rounded-full bg-card">
        <Icon as={UserRound} size={16} className="text-secondary-foreground" />
      </View>
      <View className="min-w-0 flex-1">
        <Text className="text-sm font-semibold text-foreground" numberOfLines={1}>
          {technicianName}
        </Text>
        <Text className="text-xs text-muted-foreground">
          {count === 1 ? "1 ticket en cola" : `${count} tickets en cola`}
        </Text>
      </View>
      <View className="min-w-8 items-center rounded-full bg-primary/10 px-2.5 py-1">
        <Text className="text-xs font-bold text-primary">{count}</Text>
      </View>
    </View>
  </View>
);

export const TeamTicketList = ({
  tickets,
  groupByTechnician = true,
  contentContainerStyle,
  refreshControl,
}: TeamTicketListProps) => {
  const navigation = useNavigation<TeamListNavigation>();

  const handleOpenTicket = React.useCallback(
    (casoId: string) => {
      navigation.navigate("TicketDetalle", { casoId });
    },
    [navigation],
  );

  const rows = React.useMemo(
    () => buildRows(tickets, groupByTechnician),
    [tickets, groupByTechnician],
  );

  const renderItem = React.useCallback(
    ({ item }: { item: TeamListRow }) => {
      if (item.kind === "header") {
        return (
          <TeamGroupHeader
            technicianName={item.technicianName}
            count={item.count}
            showDivider={item.showDivider}
          />
        );
      }
      return (
        <TeamTicketCard
          caso={item.caso}
          showTechnician={item.showTechnician}
          onOpen={handleOpenTicket}
        />
      );
    },
    [handleOpenTicket],
  );

  return (
    <FlatList
      data={rows}
      keyExtractor={(item) => item.key}
      renderItem={renderItem}
      className="flex-1"
      contentContainerClassName="gap-2 px-4 py-4"
      contentContainerStyle={contentContainerStyle}
      refreshControl={refreshControl}
      initialNumToRender={8}
      maxToRenderPerBatch={8}
      windowSize={7}
      removeClippedSubviews={Platform.OS === "android"}
    />
  );
};
