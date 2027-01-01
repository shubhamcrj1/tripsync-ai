package com.tripsync.service;

import com.tripsync.domain.TripExpense;
import com.tripsync.domain.User;
import com.tripsync.dto.TripDtos.SettlementDto;
import org.springframework.stereotype.Service;

import java.util.*;

@Service
public class ExpenseSettlementService {

    /**
     * Computes simplified "Who Pays Whom" settlements across trip participants.
     */
    public List<SettlementDto> computeSettlements(List<TripExpense> expenses, List<User> participants) {
        if (expenses.isEmpty() || participants.size() < 2) {
            return List.of();
        }

        double total = expenses.stream().mapToDouble(TripExpense::getAmountInr).sum();
        double fairShare = total / participants.size();

        Map<String, Double> paidByName = new LinkedHashMap<>();
        for (User u : participants) {
            paidByName.put(u.getFullName(), 0.0);
        }
        for (TripExpense e : expenses) {
            paidByName.merge(e.getPaidBy().getFullName(), e.getAmountInr(), Double::sum);
        }

        record Balance(String name, double net) {}
        List<Balance> debtors = new ArrayList<>();
        List<Balance> creditors = new ArrayList<>();

        for (var entry : paidByName.entrySet()) {
            double net = entry.getValue() - fairShare;
            if (net < -0.5) debtors.add(new Balance(entry.getKey(), -net));
            else if (net > 0.5) creditors.add(new Balance(entry.getKey(), net));
        }

        List<SettlementDto> settlements = new ArrayList<>();
        int i = 0, j = 0;
        while (i < debtors.size() && j < creditors.size()) {
            Balance d = debtors.get(i);
            Balance c = creditors.get(j);
            double settle = Math.min(d.net(), c.net());
            settlements.add(new SettlementDto(d.name(), c.name(), Math.round(settle * 100.0) / 100.0));

            double dRem = d.net() - settle;
            double cRem = c.net() - settle;
            if (dRem < 0.5) i++;
            else debtors.set(i, new Balance(d.name(), dRem));
            if (cRem < 0.5) j++;
            else creditors.set(j, new Balance(c.name(), cRem));
        }
        return settlements;
    }
}
